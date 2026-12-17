import io
import json
import os
import time
import urllib.request
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Dict, List, Set

import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from PIL import Image, ImageOps, UnidentifiedImageError

BASE_DIR = Path(__file__).resolve().parent
BUNDLE_DIR = BASE_DIR / "export_bundle"
BUNDLE_JSON = BUNDLE_DIR / "inference_bundle.json"
SAMPLES_DIR = BUNDLE_DIR / "sample_uploads"

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB

# Runtime state populated in lifespan()
state: Dict = {
    "bundle": None,
    "session": None,
    "input_name": None,
    "img_size": 224,
    "mean": None,
    "std": None,
    "allowed_samples": set(),
}


def download_model_if_missing(model_path: Path) -> None:
    if model_path.exists():
        return
    model_url = os.getenv("MODEL_URL", "").strip()
    if not model_url:
        raise FileNotFoundError(
            f"Model file not found at {model_path}. "
            "Place solar_flare_model.onnx there or set MODEL_URL."
        )
    model_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = model_path.with_suffix(".onnx.tmp")
    print(f"Downloading model from {model_url} ...")
    with urllib.request.urlopen(model_url, timeout=120) as resp, open(tmp_path, "wb") as out:
        while True:
            chunk = resp.read(1024 * 1024)
            if not chunk:
                break
            out.write(chunk)
    os.replace(tmp_path, model_path)
    print(f"Model saved to {model_path} ({model_path.stat().st_size / (1024**2):.1f} MB)")


@asynccontextmanager
async def lifespan(_: FastAPI):
    if not BUNDLE_JSON.exists():
        raise FileNotFoundError(f"Missing {BUNDLE_JSON}. Copy export_bundle/ into backend/.")

    with open(BUNDLE_JSON, "r", encoding="utf-8") as f:
        bundle = json.load(f)

    model_path = BUNDLE_DIR / bundle["onnx_file"]
    download_model_if_missing(model_path)

    sess_opts = ort.SessionOptions()
    sess_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    ort_threads = int(os.getenv("ORT_THREADS", "0"))
    if ort_threads > 0:
        sess_opts.intra_op_num_threads = ort_threads
        sess_opts.inter_op_num_threads = 1
        sess_opts.enable_mem_pattern = False

    session = ort.InferenceSession(
        str(model_path),
        sess_options=sess_opts,
        providers=["CPUExecutionProvider"],
    )

    sample_meta = bundle.get("sample_uploads", {})
    allowed_samples: Set[str] = {
        meta["file"] for meta in sample_meta.values() if "file" in meta
    }

    state["bundle"] = bundle
    state["session"] = session
    state["input_name"] = bundle.get("onnx_input_name") or session.get_inputs()[0].name
    state["img_size"] = int(bundle["img_size"])
    state["mean"] = np.array(bundle["mean"], dtype=np.float32).reshape(1, 1, 3)
    state["std"] = np.array(bundle["std"], dtype=np.float32).reshape(1, 1, 3)
    state["allowed_samples"] = allowed_samples

    print(f"Loaded {bundle['model_name']} | Input: {state['input_name']} ({state['img_size']}x{state['img_size']})")
    yield
    state["session"] = None


app = FastAPI(
    title="HelioGuard AI API",
    description="5-class solar flare intensity classifier powered by CoAtNet-0 (ONNX Runtime).",
    version="1.0.0",
    lifespan=lifespan,
)

raw_origins = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174",
)
allowed_origins: List[str] = [o.strip() for o in raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


def preprocess_image(image_bytes: bytes) -> np.ndarray:
    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            img = ImageOps.exif_transpose(img).convert("RGB")
            sz = state["img_size"]
            img = img.resize((sz, sz), Image.Resampling.BILINEAR)
            arr = np.asarray(img, dtype=np.float32) / 255.0
    except (UnidentifiedImageError, OSError) as exc:
        raise HTTPException(status_code=400, detail="Invalid or corrupted image file.") from exc

    arr = (arr - state["mean"]) / state["std"]
    return arr.transpose(2, 0, 1)[None, ...].astype(np.float32, copy=False)


def softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits - np.max(logits)
    exp = np.exp(shifted)
    return exp / np.sum(exp)


@app.get("/")
def root():
    return {"service": "HelioGuard AI API", "docs": "/docs", "health": "/health"}


@app.get("/health")
def health():
    bundle = state["bundle"]
    loaded = state["session"] is not None and bundle is not None
    return {
        "status": "ok" if loaded else "loading",
        "model_tag": bundle.get("winner_tag") if bundle else None,
        "model_name": bundle.get("model_name") if bundle else None,
        "img_size": state["img_size"],
        "num_samples": len(state["allowed_samples"]),
    }


@app.get("/samples")
def get_samples():
    bundle = state["bundle"]
    if bundle is None:
        raise HTTPException(status_code=503, detail="Model bundle not initialized yet.")

    info_by_id = {int(c["id"]): c for c in bundle["classes_info"]}
    samples = []
    for cid_str, meta in sorted(bundle.get("sample_uploads", {}).items(), key=lambda kv: int(kv[0])):
        cid = int(cid_str)
        cinfo = info_by_id.get(cid, {})
        samples.append({
            "class_id": cid,
            "file": meta["file"],
            "year": meta.get("year"),
            "label": cinfo.get("label", meta.get("class_name", str(cid))),
            "noaa": cinfo.get("noaa", ""),
            "url": f"/sample-files/{meta['file']}",
        })

    return {
        "model_name": bundle["model_name"],
        "img_size": state["img_size"],
        "classes_info": bundle["classes_info"],
        "samples": samples,
    }


@app.get("/sample-files/{filename}")
def serve_sample_file(filename: str):
    safe_name = os.path.basename(filename)
    if safe_name not in state["allowed_samples"]:
        raise HTTPException(status_code=404, detail="Sample file not found.")
    path = SAMPLES_DIR / safe_name
    if not path.exists():
        raise HTTPException(status_code=404, detail="Sample file missing on disk.")
    return FileResponse(path, media_type="image/png")


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    session = state["session"]
    bundle = state["bundle"]
    if session is None or bundle is None:
        raise HTTPException(status_code=503, detail="Inference engine not ready.")

    if file.content_type and not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Please upload an image file (PNG, JPG, or WebP).")

    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(image_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds 10 MB limit.")

    tensor = preprocess_image(image_bytes)

    t0 = time.perf_counter()
    logits = session.run(None, {state["input_name"]: tensor})[0][0]
    latency_ms = (time.perf_counter() - t0) * 1000.0

    probs = softmax(logits.astype(np.float64))
    pred_id = int(np.argmax(probs))
    classes_info = bundle["classes_info"]
    pred_info = classes_info[pred_id]

    major_flare_prob = float(probs[3] + probs[4]) if len(probs) >= 5 else 0.0

    prob_items = []
    for cinfo in classes_info:
        cid = int(cinfo["id"])
        prob_items.append({
            **cinfo,
            "probability": round(float(probs[cid]), 5),
        })

    return {
        "class_id": pred_id,
        "label": pred_info["label"],
        "noaa": pred_info["noaa"],
        "flux": pred_info["flux"],
        "scale": pred_info["scale"],
        "earth_impact": pred_info["earth_impact"],
        "confidence": round(float(probs[pred_id]), 5),
        "major_flare_prob": round(major_flare_prob, 5),
        "major_flare_alert": pred_id >= 3 or major_flare_prob >= 0.50,
        "probabilities": prob_items,
        "model_name": bundle["model_name"],
        "latency_ms": round(latency_ms, 1),
        "note": (
            "Trained on 3-channel NASA SDO/AIA EUV composites (131Å, 171Å, 304Å) with fixed global log1p scaling. "
            "Standard solar photos or cleaned press releases without detector flare bloom may score lower."
        ),
    }
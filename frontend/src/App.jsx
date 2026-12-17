import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Globe,
  Info,
  Loader2,
  RotateCcw,
  Sun,
  Upload,
} from "lucide-react";

const API_BASE = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

// Restrained NOAA severity palette calibrated for light paper surfaces
const CLASS_META = {
  0: {
    hex: "#475569", // Slate (Quiet / A)
    tint: "#F1F5F9",
    border: "#CBD5E1",
    text: "#334155",
  },
  1: {
    hex: "#15803D", // Forest Green (B-Class)
    tint: "#F0FDF4",
    border: "#BBF7D0",
    text: "#166534",
  },
  2: {
    hex: "#A16207", // Muted Ochre (C-Class)
    tint: "#FEFCE8",
    border: "#FDE68A",
    text: "#854D0E",
  },
  3: {
    hex: "#C2410C", // Burnt Sienna (M-Class)
    tint: "#FFF7ED",
    border: "#FED7AA",
    text: "#9A3412",
  },
  4: {
    hex: "#B91C1C", // Deep Crimson (X-Class)
    tint: "#FEF2F2",
    border: "#FECACA",
    text: "#991B1B",
  },
};

const DEFAULT_CLASSES = [
  {
    id: 0,
    label: "No Flare",
    noaa: "Quiet / A",
    flux: "< 10⁻⁷ W/m²",
    scale: "None",
    earth_impact: "Calm solar surface. No expected impact on Earth or satellites.",
  },
  {
    id: 1,
    label: "Very Low",
    noaa: "B-Class",
    flux: "10⁻⁷ – 10⁻⁶ W/m²",
    scale: "None",
    earth_impact: "Minor background energy release. Too weak to affect Earth systems.",
  },
  {
    id: 2,
    label: "Moderate",
    noaa: "C-Class",
    flux: "10⁻⁶ – 10⁻⁵ W/m²",
    scale: "None",
    earth_impact: "Small localized flare. Rarely causes noticeable effects on Earth.",
  },
  {
    id: 3,
    label: "Big",
    noaa: "M-Class",
    flux: "10⁻⁵ – 10⁻⁴ W/m²",
    scale: "R1–R2",
    earth_impact: "Strong eruption. Can cause brief polar HF radio blackouts and minor radiation alerts.",
  },
  {
    id: 4,
    label: "Destructive",
    noaa: "X-Class",
    flux: "≥ 10⁻⁴ W/m²",
    scale: "R3–R5",
    earth_impact: "Extreme storm. Can trigger wide sunlit radio blackouts, GPS errors, and satellite/grid risk.",
  },
];

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function SolarArc() {
  const [reducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );

  // Path M 30 50 Q 180 -18 330 50 peaks at (180, 16) and crosses horizon y=38 at x=59 and x=301
  const motionPath = "M 30 50 Q 180 -18 330 50";
  const visibleArc = "M 59 38 Q 180 -6 301 38";
  const rays = [0, 45, 90, 135, 180, 225, 270, 315];

  return (
    <div
      className="order-3 flex w-full justify-center md:order-2 md:w-auto md:flex-1 md:px-4"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 360 50"
        className="h-12 w-full max-w-[340px]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <clipPath id="hg-horizon-clip">
            <rect x="0" y="0" width="360" height="38" />
          </clipPath>
        </defs>

        {/* Dashed solar path arc above the horizon */}
        <path
          d={visibleArc}
          stroke="#D6D3CD"
          strokeWidth="1"
          strokeDasharray="2.5 3.5"
        />

        {/* Minimal zenith and horizon tick marks */}
        <line x1="180" y1="6" x2="180" y2="9.5" stroke="#CFCBC2" strokeWidth="1" />
        <line x1="59" y1="36" x2="59" y2="40" stroke="#A8A39A" strokeWidth="1" />
        <line x1="301" y1="36" x2="301" y2="40" stroke="#A8A39A" strokeWidth="1" />

        {/* Flat 2D vector sun clipped cleanly at horizon line (y=38) */}
        <g clipPath="url(#hg-horizon-clip)">
          <g
            color="#D97706"
            transform={reducedMotion ? "translate(255, 24.5)" : undefined}
          >
            {!reducedMotion && (
              <>
                <animateMotion
                  path={motionPath}
                  dur="28s"
                  repeatCount="indefinite"
                  calcMode="linear"
                />
                <animate
                  attributeName="color"
                  values="#C2410C;#D97706;#D97706;#C2410C"
                  keyTimes="0;0.22;0.78;1"
                  dur="28s"
                  repeatCount="indefinite"
                />
              </>
            )}

            {/* Faint flat outer ring (no blur or gradient) */}
            <circle cx="0" cy="0" r="10.2" fill="currentColor" fillOpacity="0.1" />

            {/* Slowly rotating geometric rays */}
            <g>
              {!reducedMotion && (
                <animateTransform
                  attributeName="transform"
                  type="rotate"
                  from="0"
                  to="360"
                  dur="48s"
                  repeatCount="indefinite"
                />
              )}
              {rays.map((deg) => (
                <line
                  key={deg}
                  x1="0"
                  y1="-7.3"
                  x2="0"
                  y2="-9.6"
                  stroke="currentColor"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  transform={`rotate(${deg})`}
                />
              ))}
            </g>

            {/* Core 2D sun disc */}
            <circle cx="0" cy="0" r="5.3" fill="currentColor" />
          </g>
        </g>

        {/* Flat horizon hairline */}
        <line x1="18" y1="38" x2="342" y2="38" stroke="#CFCBC2" strokeWidth="1" />

        {/* Subtle warm contact accent right as the sun rises or sets */}
        {!reducedMotion && (
          <>
            <line
              x1="46"
              y1="38"
              x2="72"
              y2="38"
              stroke="#C2410C"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0"
            >
              <animate
                attributeName="opacity"
                values="0;0.65;0;0"
                keyTimes="0;0.1;0.22;1"
                dur="28s"
                repeatCount="indefinite"
              />
            </line>
            <line
              x1="288"
              y1="38"
              x2="314"
              y2="38"
              stroke="#C2410C"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0"
            >
              <animate
                attributeName="opacity"
                values="0;0;0.65;0"
                keyTimes="0;0.78;0.9;1"
                dur="28s"
                repeatCount="indefinite"
              />
            </line>
          </>
        )}
      </svg>
    </div>
  );
}

export default function App() {
  const inputRef = useRef(null);
  const [apiStatus, setApiStatus] = useState("checking"); // checking | online | offline
  const [modelName, setModelName] = useState("CoAtNet-0");
  const [classesInfo, setClassesInfo] = useState(DEFAULT_CLASSES);
  const [samples, setSamples] = useState([]);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [activeSampleId, setActiveSampleId] = useState(null);
  const [dragActive, setDragActive] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  // Override any lingering dark class / radial background from index.html or index.css
  useEffect(() => {
    document.documentElement.classList.remove("dark");
    document.documentElement.style.colorScheme = "light";
    document.body.style.backgroundColor = "#F7F7F5";
    document.body.style.backgroundImage = "none";
    document.body.style.color = "#1A1918";
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const [hRes, sRes] = await Promise.all([
          fetch(`${API_BASE}/health`),
          fetch(`${API_BASE}/samples`),
        ]);
        if (!hRes.ok) throw new Error("Health check failed");
        const hData = await hRes.json();
        if (!cancelled) {
          setApiStatus(hData.status === "ok" ? "online" : "checking");
          if (hData.model_name) setModelName(hData.model_name);
        }
        if (sRes.ok) {
          const sData = await sRes.json();
          if (!cancelled) {
            if (Array.isArray(sData.classes_info) && sData.classes_info.length === 5) {
              setClassesInfo(sData.classes_info);
            }
            if (Array.isArray(sData.samples)) setSamples(sData.samples);
          }
        }
      } catch {
        if (!cancelled) setApiStatus("offline");
      }
    }
    init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function setFileAndPreview(file, sampleId = null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select a PNG, JPG, or WebP solar image.");
      return;
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setActiveSampleId(sampleId);
    setResult(null);
    setError("");
  }

  async function runPrediction(fileToSend = selectedFile) {
    if (!fileToSend) {
      setError("Upload an SDO solar image or choose one of the 5 test samples.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", fileToSend);
      const res = await fetch(`${API_BASE}/predict`, {
        method: "POST",
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.detail || "Classification request failed.");
      setResult(data);
      setApiStatus("online");
    } catch (err) {
      setError(err.message || "Unable to reach the FastAPI server at " + API_BASE);
    } finally {
      setLoading(false);
    }
  }

  async function handleSampleClick(sample) {
    setError("");
    setLoading(true);
    try {
      const resp = await fetch(`${API_BASE}${sample.url}`);
      if (!resp.ok) throw new Error("Failed to load sample image from backend.");
      const blob = await resp.blob();
      const file = new File([blob], sample.file, { type: "image/png" });
      setFileAndPreview(file, sample.class_id);
      await runPrediction(file);
    } catch (err) {
      setError(err.message || "Sample load failed.");
      setLoading(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) setFileAndPreview(file, null);
  }

  function handleReset() {
    setSelectedFile(null);
    setPreviewUrl("");
    setActiveSampleId(null);
    setResult(null);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  const predMeta = result ? CLASS_META[result.class_id] || CLASS_META[0] : null;
  const activeSample = samples.find((s) => s.class_id === activeSampleId) || null;
  const shortModel = modelName.split(".")[0];

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-[#1A1918] antialiased">
      {/* Top Instrument Bar */}
      <header className="border-b border-[#E5E3DE] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <div className="order-1 flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded border border-[#E5E3DE] bg-[#FAF9F7] text-[#1A1918]">
              <Sun className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h1 className="text-[17px] font-semibold tracking-tight text-[#1A1918]">
                HelioGuard AI
              </h1>
              <span className="text-xs text-[#6E6A63]">
                Solar Flare Intensity Classifier &middot; NASA SDOMLv2
              </span>
            </div>
          </div>

          <SolarArc />

          <div className="order-2 flex items-center gap-2 rounded border border-[#E5E3DE] bg-[#FAF9F7] px-2.5 py-1 text-[11px] font-medium text-[#4A4741] md:order-3">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor:
                  apiStatus === "online"
                    ? "#15803D"
                    : apiStatus === "offline"
                    ? "#B91C1C"
                    : "#A16207",
              }}
            />
            <span className="font-mono tracking-tight">
              {apiStatus === "online"
                ? `ONLINE · ${shortModel}`
                : apiStatus === "offline"
                ? "API OFFLINE"
                : "CONNECTING"}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8">
        {/* Primary 2-Column Instrument Panel */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Input Frame & Sample Selector */}
          <section className="flex flex-col rounded-md border border-[#E5E3DE] bg-[#FFFFFF] p-6 lg:col-span-5">
            <div className="mb-4 flex items-center justify-between border-b border-[#EFECE7] pb-3">
              
              {(selectedFile || result) && (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#5F5C56] transition hover:text-[#1A1918]"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  Clear
                </button>
              )}
            </div>

            {/* Flat Aperture Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  inputRef.current?.click();
                }
              }}
              className={`flex min-h-[256px] cursor-pointer flex-col items-center justify-center rounded border border-dashed px-4 py-6 text-center transition ${
                dragActive
                  ? "border-[#1A1918] bg-[#F1F0EC]"
                  : "border-[#CFCBC2] bg-[#FAF9F7] hover:border-[#8C887F]"
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => setFileAndPreview(e.target.files?.[0], null)}
              />

              {previewUrl ? (
                <div className="flex flex-col items-center gap-3">
                  <div className="rounded border border-[#E5E3DE] bg-[#111110] p-1">
                    <img
                      src={previewUrl}
                      alt="Selected solar frame preview"
                      className="h-44 w-44 rounded-[2px] object-cover"
                    />
                  </div>
                  <div className="text-center">
                    <p className="max-w-[260px] truncate font-mono text-[11px] text-[#1A1918]">
                      {selectedFile?.name}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6E6A63]">
                      {activeSample
                        ? `Test holdout · Year ${activeSample.year} · True class ${activeSample.class_id}`
                        : formatBytes(selectedFile?.size)}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded border border-[#E5E3DE] bg-[#FFFFFF] text-[#5F5C56]">
                    <Upload className="h-4 w-4" strokeWidth={1.75} />
                  </div>
                  <p className="text-sm font-medium text-[#1A1918]">
                    Drop an SDO EUV composite or browse
                  </p>
                  <p className="text-xs text-[#6E6A63]">
                    PNG, JPG, or WebP &middot; Resized to 224&times;224 px
                  </p>
                </div>
              )}
            </div>

            {/* Built-in Unseen Test Samples */}
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-medium text-[#4A4741]">
                  Unseen test samples (2015 / 2017)
                </p>
                <span className="font-mono text-[10px] text-[#8A867E]">
                  1 click to run
                </span>
              </div>

              {samples.length > 0 ? (
                <div className="grid grid-cols-5 gap-2">
                  {samples.map((s) => {
                    const meta = CLASS_META[s.class_id] || CLASS_META[0];
                    const active = activeSampleId === s.class_id;
                    return (
                      <button
                        key={s.class_id}
                        type="button"
                        disabled={loading}
                        onClick={() => handleSampleClick(s)}
                        className={`flex flex-col items-center gap-1.5 rounded border p-1.5 text-center transition disabled:cursor-not-allowed disabled:opacity-50 ${
                          active
                            ? "border-[#1A1918] bg-[#F4F3EF]"
                            : "border-[#E5E3DE] bg-[#FAF9F7] hover:border-[#A8A39A]"
                        }`}
                      >
                        <img
                          src={`${API_BASE}${s.url}`}
                          alt={`${s.label} sample`}
                          className="h-11 w-11 rounded-[2px] bg-[#111110] object-cover"
                        />
                        <div className="flex items-center gap-1">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: meta.hex }}
                          />
                          <span className="font-mono text-[10px] font-medium text-[#1A1918]">
                            C{s.class_id}
                          </span>
                        </div>
                        <span className="w-full truncate text-[10px] leading-none text-[#5F5C56]">
                          {s.label.split(" ")[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded border border-[#E5E3DE] bg-[#FAF9F7] px-3 py-2.5 text-xs text-[#6E6A63]">
                  Sample images populate once the local FastAPI backend responds.
                </div>
              )}
            </div>

            {error && (
              <div className="mt-4 flex items-start gap-2 rounded border border-[#FECACA] bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#991B1B]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              disabled={loading || !selectedFile}
              onClick={() => runPrediction()}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded bg-[#1A1918] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition hover:bg-[#312F2C] disabled:cursor-not-allowed disabled:bg-[#CFCBC2] disabled:text-[#6E6A63]"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
                  Running inference...
                </>
              ) : (
                <>
                  Run Classification
                  <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
                </>
              )}
            </button>

            <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-[#6E6A63]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8A867E]" strokeWidth={1.75} />
              <span>
                Trained on 3-channel AIA EUV composites (R: 131&nbsp;&Aring;, G: 171&nbsp;&Aring;, B: 304&nbsp;&Aring;) with fixed global <code className="font-mono text-[10px]">log1p</code> scaling.
              </span>
            </p>
          </section>

          {/* Right Column: Classification Readout */}
          <section className="flex flex-col rounded-md border border-[#E5E3DE] bg-[#FFFFFF] p-6 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between border-b border-[#EFECE7] pb-3">
              <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#5F5C56]">
                Classification Output
              </h2>
              {result && (
                <span className="font-mono text-[11px] tabular-nums text-[#5F5C56]">
                  {result.latency_ms.toFixed(1)} ms &middot; CPU &middot; ONNX FP32
                </span>
              )}
            </div>

            {!result ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded border border-[#EFECE7] bg-[#FAF9F7] px-6 py-16 text-center">
                <div className="mb-3 h-10 w-10 rounded-full border border-[#D6D3CD] bg-[#FFFFFF] p-2.5 text-[#8A867E]">
                  <Sun className="h-full w-full" strokeWidth={1.5} />
                </div>
                <p className="text-sm font-medium text-[#1A1918]">
                  Awaiting input frame
                </p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#6E6A63]">
                  Select any test sample on the left or upload an SDO EUV composite to inspect class probabilities, combined M+/X risk, and Earth-impact assessment.
                </p>
              </div>
            ) : (
              <div className="flex flex-1 flex-col gap-6">
                {/* Primary Verdict Strip */}
                <div
                  className="rounded border border-[#E5E3DE] px-5 py-4"
                  style={{
                    backgroundColor: predMeta.tint,
                    borderLeftWidth: "3px",
                    borderLeftColor: predMeta.hex,
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <p
                        className="font-mono text-[11px] font-medium uppercase tracking-[0.06em]"
                        style={{ color: predMeta.text }}
                      >
                        Predicted Tier &middot; Class {result.class_id}
                      </p>
                      <h3 className="mt-1 text-2xl font-semibold tracking-tight text-[#1A1918]">
                        {result.label}{" "}
                        <span className="font-normal text-[#5F5C56]">
                          ({result.noaa})
                        </span>
                      </h3>
                      <p className="mt-1.5 text-xs text-[#4A4741]">
                        Peak X-ray flux:{" "}
                        <span className="font-mono font-medium tabular-nums text-[#1A1918]">
                          {result.flux}
                        </span>
                        {result.scale && result.scale !== "None"
                          ? `  ·  NOAA Radio Scale: ${result.scale}`
                          : "  ·  NOAA Radio Scale: None"}
                      </p>
                    </div>
                    <div className="text-left sm:text-right">
                      <div className="font-mono text-3xl font-semibold leading-none tabular-nums text-[#1A1918]">
                        {(result.confidence * 100).toFixed(1)}%
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#5F5C56]">
                        Softmax confidence
                      </p>
                    </div>
                  </div>
                </div>

                {/* Probability Breakdown (Winning Class Highlighted Only) */}
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <h4 className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#5F5C56]">
                      Class Probability Distribution
                    </h4>
                    <span className="font-mono text-[10px] text-[#8A867E]">
                      Sum = 100.0%
                    </span>
                  </div>
                  <div className="space-y-3">
                    {result.probabilities.map((p) => {
                      const pct = p.probability * 100;
                      const isWinner = p.id === result.class_id;
                      const winnerMeta = CLASS_META[p.id] || CLASS_META[0];
                      return (
                        <div
                          key={p.id}
                          className="grid grid-cols-12 items-center gap-3 text-xs"
                        >
                          <div
                            className={`col-span-5 truncate sm:col-span-4 ${
                              isWinner
                                ? "font-semibold text-[#1A1918]"
                                : "text-[#5F5C56]"
                            }`}
                          >
                            <span className="mr-1.5 font-mono text-[11px] text-[#8A867E]">
                              {p.id}
                            </span>
                            {p.label}{" "}
                            <span className="text-[11px] font-normal text-[#8A867E]">
                              {p.noaa.split(" ")[0]}
                            </span>
                          </div>
                          <div className="col-span-5 h-2 overflow-hidden rounded-[2px] bg-[#EFECE7] sm:col-span-6">
                            <div
                              className="h-full rounded-[2px] transition-all duration-300"
                              style={{
                                width: `${pct > 0 ? Math.max(1, pct) : 0}%`,
                                backgroundColor: isWinner ? winnerMeta.hex : "#C9C5BC",
                              }}
                            />
                          </div>
                          <div
                            className={`col-span-2 text-right font-mono text-[12px] tabular-nums ${
                              isWinner
                                ? "font-semibold text-[#1A1918]"
                                : "text-[#6E6A63]"
                            }`}
                          >
                            {pct.toFixed(1)}%
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Combined M+ / X Alert Readout */}
                <div className="border-t border-[#EFECE7] pt-4">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-medium text-[#1A1918]">
                      Major Flare Probability (M + X Combined)
                    </span>
                    <span
                      className="font-mono text-[11px] font-medium tabular-nums"
                      style={{
                        color: result.major_flare_alert ? "#9A3412" : "#166534",
                      }}
                    >
                      {(result.major_flare_prob * 100).toFixed(1)}% &middot;{" "}
                      {result.major_flare_alert ? "Elevated" : "Baseline"}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[#EFECE7]">
                    <div
                      className="h-full rounded-[2px] transition-all duration-300"
                      style={{
                        width: `${Math.max(1, result.major_flare_prob * 100)}%`,
                        backgroundColor: result.major_flare_alert ? "#C2410C" : "#475569",
                      }}
                    />
                  </div>
                </div>

                {/* Earth Impact Description */}
                <div className="border-t border-[#EFECE7] pt-4">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#1A1918]">
                    <Globe className="h-3.5 w-3.5 text-[#5F5C56]" strokeWidth={1.75} />
                    Expected Earth &amp; Space-Weather Impact
                  </div>
                  <p className="text-sm leading-relaxed text-[#3E3C37]">
                    {result.earth_impact}
                  </p>
                </div>

                {/* Model Telemetry Footer */}
                <div className="mt-auto border-t border-[#EFECE7] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#6E6A63]">
                    <span>Model: {result.model_name}</span>
                    <span className="tabular-nums">
                      Holdout benchmark: M+ TSS 0.767 &middot; &plusmn;1 Tier 95.4%
                    </span>
                  </div>
                  {result.note && (
                    <p className="mt-2 text-[11px] leading-relaxed text-[#8A867E]">
                      {result.note}
                    </p>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>

        {/* NOAA GOES Reference Table */}
        <section className="mt-8 rounded-md border border-[#E5E3DE] bg-[#FFFFFF]">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E3DE] px-6 py-4">
            <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#5F5C56]">
              NOAA GOES Solar Flare Scale Reference
            </h3>
            <span className="font-mono text-[11px] text-[#8A867E]">
              1&ndash;8 &Aring; Peak X-Ray Flux
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#EFECE7] bg-[#FAF9F7] text-[11px] font-medium text-[#5F5C56]">
                  <th className="px-6 py-2.5">Tier</th>
                  <th className="px-4 py-2.5">NOAA Class</th>
                  <th className="px-4 py-2.5">Peak Flux</th>
                  <th className="px-4 py-2.5">Radio Scale</th>
                  <th className="px-6 py-2.5">Typical Earth Impact</th>
                </tr>
              </thead>
              <tbody>
                {classesInfo.map((c) => {
                  const meta = CLASS_META[c.id] || CLASS_META[0];
                  const isActive = result?.class_id === c.id;
                  return (
                    <tr
                      key={c.id}
                      className="border-b border-[#EFECE7] last:border-b-0"
                      style={{
                        backgroundColor: isActive ? meta.tint : "transparent",
                      }}
                    >
                      <td className="px-6 py-3 font-medium text-[#1A1918]">
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: meta.hex }}
                          />
                          <span className="font-mono text-[11px] text-[#6E6A63]">
                            {c.id}
                          </span>
                          <span className={isActive ? "font-semibold" : "font-medium"}>
                            {c.label}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#3E3C37]">{c.noaa}</td>
                      <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-[#3E3C37]">
                        {c.flux}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#5F5C56]">
                        {c.scale}
                      </td>
                      <td className="px-6 py-3 leading-relaxed text-[#4A4741]">
                        {c.earth_impact}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="mt-8 border-t border-[#E5E3DE] pt-4 text-center text-[11px] text-[#8A867E]">
          HelioGuard AI &middot; NASA SDOMLv2 (AWS Open Data) &middot; NOAA GOES Catalog &middot; CoAtNet-0 (ONNX Runtime) &middot; Educational research prototype, not an operational space-weather alert service.
        </footer>
      </main>
    </div>
  );
}
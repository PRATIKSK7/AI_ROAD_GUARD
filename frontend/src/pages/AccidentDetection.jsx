import { useCallback, useEffect, useRef, useState } from "react";
import {
  LuUpload,
  LuZap,
  LuTriangleAlert,
  LuCircleCheck,
  LuDownload,
  LuFileVideo,
  LuLoaderCircle,
} from "react-icons/lu";
import { api, mediaUrl } from "../api/client";

const ACCEPTED_EXT = [".mp4", ".avi", ".mov", ".mkv", ".webm", ".jpg", ".jpeg", ".png"];

export default function AccidentDetection({ systemHealth, onAnalysisComplete, onToast }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isImage, setIsImage] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [conf, setConf] = useState(0.25);
  const [sendAlert, setSendAlert] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const inputRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [previewUrl]);

  const validateAndSelect = useCallback((f) => {
    if (!f) return;
    const ext = f.name.slice(f.name.lastIndexOf(".")).toLowerCase();
    if (!ACCEPTED_EXT.includes(ext)) {
      setError(`Unsupported format (${ext}). Supported: ${ACCEPTED_EXT.join(", ")}`);
      return;
    }
    setError("");
    setResult(null);
    setProgress(0);
    setFile(f);
    setIsImage(f.type.startsWith("image/") || [".jpg", ".jpeg", ".png"].includes(ext));
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(f));
  }, [previewUrl]);

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    validateAndSelect(e.dataTransfer.files?.[0]);
  };

  const handleAnalyze = async () => {
    if (!file || loading) return;
    setError("");
    setLoading(true);
    setProgress(8);

    timerRef.current = setInterval(() => {
      setProgress((p) => (p >= 88 ? 88 : Math.min(88, p + Math.round(Math.random() * 8 + 3))));
    }, 350);

    try {
      const data = await api.uploadVideo(file, { conf, sendAlert });
      clearInterval(timerRef.current);
      setProgress(100);
      setResult(data);
      onToast?.({
        variant: data.status?.includes("ACCIDENT") && !data.status?.includes("NO ") ? "red" : "green",
        title: `Analysis Complete · ${data.filename}`,
        message: `${data.status} (${data.confidence}%)`,
      });
      onAnalysisComplete?.(data);
    } catch (err) {
      clearInterval(timerRef.current);
      setProgress(0);
      setError(err.message || "YOLOv8 inference failed");
      onToast?.({ variant: "red", title: "Analysis failed", message: err.message });
    } finally {
      setLoading(false);
    }
  };

  const isAccident = result?.status === "ACCIDENT DETECTED";

  return (
    <div>
      <div className="rg-page-header">
        <div>
          <h1 className="rg-page-title">Accident Detection Workspace</h1>
          <p className="rg-page-desc">
            Upload road footage or traffic frames to execute the live FastAPI + YOLOv8 inference, vehicle detection, and PDF report pipeline.
          </p>
        </div>
        <span className="rg-badge cyan rg-mono">
          Pipeline: {systemHealth?.models?.accident_model?.weights_path || "weights/best.pt"} + yolov8n.pt
        </span>
      </div>

      <div className="rg-grid-2">
        {/* Left: Upload + Config */}
        <div className="rg-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="rg-card-head" style={{ marginBottom: 0 }}>
            <div className="rg-card-title">
              <LuFileVideo size={17} style={{ color: "var(--cyan)" }} />
              Footage Ingestion &amp; Configuration
            </div>
            <span className="rg-badge cyan">Real Inference</span>
          </div>

          <div
            className={`rg-dropzone${dragOver ? " active" : ""}`}
            onDrop={onDrop}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onClick={() => inputRef.current?.click()}
          >
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPTED_EXT.join(",")}
              onChange={(e) => validateAndSelect(e.target.files?.[0])}
              style={{ display: "none" }}
            />
            <LuUpload size={38} style={{ color: "var(--cyan)", marginBottom: 10 }} />
            {file ? (
              <>
                <div style={{ fontWeight: 700, color: "var(--green)" }}>{file.name}</div>
                <div className="rg-mono" style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
                  {(file.size / 1024 / 1024).toFixed(2)} MB · Ready for YOLOv8 pipeline
                </div>
              </>
            ) : (
              <>
                <div style={{ fontWeight: 600, fontSize: 14.5 }}>
                  Drag &amp; drop road video or frame here
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 5 }}>
                  or click to browse · MP4, AVI, MOV, MKV, WEBM, JPG, PNG
                </div>
              </>
            )}
          </div>

          {previewUrl && (
            <div className="rg-preview-frame" style={{ maxHeight: 230 }}>
              {isImage ? (
                <img src={previewUrl} alt="Selected preview" />
              ) : (
                <video src={previewUrl} controls style={{ width: "100%", height: "100%", objectFit: "contain" }} />
              )}
            </div>
          )}

          {/* Configuration */}
          <div className="rg-card" style={{ padding: 14, background: "rgba(9,13,20,0.5)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 6 }}>
              <span>YOLOv8 Confidence Threshold</span>
              <span className="rg-mono" style={{ color: "var(--cyan)", fontWeight: 700 }}>
                {Math.round(conf * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={0.9}
              step={0.05}
              value={conf}
              onChange={(e) => setConf(Number(e.target.value))}
              style={{ width: "100%", accentColor: "#00C8FF", marginBottom: 12 }}
            />

            <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12.5, cursor: "pointer" }}>
              <span>
                Send Twilio WhatsApp emergency alert if accident detected (opt-in)
                {!systemHealth?.twilio?.configured && (
                  <span style={{ color: "var(--amber)", marginLeft: 6 }}>(Twilio not configured)</span>
                )}
              </span>
              <input
                type="checkbox"
                checked={sendAlert}
                onChange={(e) => setSendAlert(e.target.checked)}
                style={{ accentColor: "#00C8FF", width: 16, height: 16 }}
              />
            </label>
          </div>

          {loading && (
            <div className="rg-card" style={{ padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 8 }}>
                <span>Running YOLOv8 inference &amp; generating PDF report…</span>
                <span className="rg-mono" style={{ color: "var(--cyan)" }}>{progress}%</span>
              </div>
              <div style={{ height: 6, background: "rgba(255,255,255,0.08)", borderRadius: 99, overflow: "hidden" }}>
                <div
                  style={{
                    width: `${progress}%`,
                    height: "100%",
                    background: "linear-gradient(90deg, #00C8FF, #20D6A1)",
                    transition: "width 0.3s ease",
                  }}
                />
              </div>
            </div>
          )}

          {error && (
            <div
              style={{
                padding: "10px 13px",
                borderRadius: 10,
                background: "var(--red-soft)",
                border: "1px solid var(--red-border)",
                color: "#FFB3BA",
                fontSize: 12.5,
              }}
            >
              {error}
            </div>
          )}

          <button
            type="button"
            className="rg-btn rg-btn-primary"
            onClick={handleAnalyze}
            disabled={!file || loading}
            style={{ width: "100%", height: 44 }}
          >
            {loading ? <LuLoaderCircle size={17} className="rg-spin" /> : <LuZap size={17} />}
            {loading ? "Processing with YOLOv8…" : "Start AI Analysis"}
          </button>
        </div>

        {/* Right: Results */}
        <div className="rg-card" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="rg-card-head" style={{ marginBottom: 0 }}>
            <div className="rg-card-title">Inference Results &amp; Evidence</div>
            {result && (
              <span className={`rg-badge ${isAccident ? "red" : "green"}`}>
                {isAccident ? <LuTriangleAlert size={12} /> : <LuCircleCheck size={12} />}
                {result.status}
              </span>
            )}
          </div>

          {!result ? (
            <div
              style={{
                flex: 1,
                minHeight: 340,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                color: "var(--text-secondary)",
                border: "1px dashed var(--border-subtle)",
                borderRadius: 12,
                padding: 24,
              }}
            >
              <LuFileVideo size={42} style={{ opacity: 0.35, marginBottom: 10 }} />
              <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>
                Awaiting Analysis
              </div>
              <div style={{ fontSize: 12.5, maxWidth: 320, marginTop: 4 }}>
                Upload a video or frame on the left and click Start AI Analysis to inspect real YOLOv8 results.
              </div>
            </div>
          ) : (
            <>
              <div
                style={{
                  padding: "14px 16px",
                  borderRadius: 12,
                  background: isAccident ? "var(--red-soft)" : "var(--green-soft)",
                  border: `1px solid ${isAccident ? "var(--red-border)" : "var(--green-border)"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: 15 }}>
                    {result.incident_code ? `${result.incident_code} · ` : ""}
                    {result.status}
                  </div>
                  <div className="rg-mono" style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 2 }}>
                    {result.filename} · Processed in {result.processing_time_sec}s
                  </div>
                </div>
                <div className="rg-mono" style={{ fontSize: 22, fontWeight: 800, color: "var(--cyan)" }}>
                  {result.confidence}%
                </div>
              </div>

              {/* Annotated Evidence Frame */}
              {result.screenshot_url && (
                <div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 6 }}>
                    Captured Frame with YOLOv8 Detection Overlay
                  </div>
                  <div className="rg-preview-frame">
                    <img src={mediaUrl(result.screenshot_url)} alt="Analyzed frame" />
                    <div className="rg-hud-overlay">
                      {(result.vehicle_detections || []).map(
                        (b, i) =>
                          b.norm_bbox && (
                            <div
                              key={`v-${i}`}
                              style={{
                                position: "absolute",
                                left: `${b.norm_bbox[0] * 100}%`,
                                top: `${b.norm_bbox[1] * 100}%`,
                                width: `${(b.norm_bbox[2] - b.norm_bbox[0]) * 100}%`,
                                height: `${(b.norm_bbox[3] - b.norm_bbox[1]) * 100}%`,
                                border: "2px solid #00C8FF",
                                borderRadius: 4,
                              }}
                            >
                              <span
                                style={{
                                  position: "absolute",
                                  top: -18,
                                  left: -1,
                                  background: "#00C8FF",
                                  color: "#04121F",
                                  fontSize: 9.5,
                                  fontWeight: 700,
                                  padding: "1px 5px",
                                  borderRadius: 3,
                                }}
                              >
                                {b.label} {b.confidence}%
                              </span>
                            </div>
                          )
                      )}
                      {(result.model_detections || []).map(
                        (b, i) =>
                          b.norm_bbox && (
                            <div
                              key={`m-${i}`}
                              style={{
                                position: "absolute",
                                left: `${b.norm_bbox[0] * 100}%`,
                                top: `${b.norm_bbox[1] * 100}%`,
                                width: `${(b.norm_bbox[2] - b.norm_bbox[0]) * 100}%`,
                                height: `${(b.norm_bbox[3] - b.norm_bbox[1]) * 100}%`,
                                border: "2px solid #FF3B4F",
                                borderRadius: 4,
                              }}
                            >
                              <span
                                style={{
                                  position: "absolute",
                                  bottom: -18,
                                  left: -1,
                                  background: "#FF3B4F",
                                  color: "#fff",
                                  fontSize: 9.5,
                                  fontWeight: 700,
                                  padding: "1px 5px",
                                  borderRadius: 3,
                                }}
                              >
                                {b.label} {b.confidence}%
                              </span>
                            </div>
                          )
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="rg-grid-3">
                <div className="rg-tel-cell">
                  <div className="rg-tel-k">Vehicles Found</div>
                  <div className="rg-tel-v" style={{ fontSize: 12 }}>
                    {result.vehicles_detected?.length ? result.vehicles_detected.join(", ") : "None"}
                  </div>
                </div>
                <div className="rg-tel-cell">
                  <div className="rg-tel-k">best.pt Boxes</div>
                  <div className="rg-tel-v">{result.total_model_boxes ?? 0}</div>
                </div>
                <div className="rg-tel-cell">
                  <div className="rg-tel-k">Alert Status</div>
                  <div className="rg-tel-v" style={{ fontSize: 12 }}>
                    {result.alert?.status || "not_triggered"}
                  </div>
                </div>
              </div>

              {result.alert?.error && (
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: 10,
                    background: "var(--amber-soft)",
                    border: "1px solid var(--amber-border)",
                    fontSize: 12,
                    color: "#FFE1A8",
                  }}
                >
                  {result.alert.error}
                </div>
              )}

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: "auto" }}>
                {result.pdf_report_url && (
                  <a
                    href={mediaUrl(result.pdf_report_url)}
                    target="_blank"
                    rel="noreferrer"
                    className="rg-btn rg-btn-primary"
                  >
                    <LuDownload size={15} />
                    Download PDF Report
                  </a>
                )}
                {result.annotated_video_url && (
                  <a
                    href={mediaUrl(result.annotated_video_url)}
                    target="_blank"
                    rel="noreferrer"
                    className="rg-btn"
                  >
                    View Annotated Output
                  </a>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

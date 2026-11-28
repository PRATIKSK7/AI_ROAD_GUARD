import {
  LuX,
  LuDownload,
  LuVideo,
  LuTriangleAlert,
  LuCircleCheck,
  LuMessageSquare,
  LuClock,
} from "react-icons/lu";
import { mediaUrl } from "../api/client";

export default function IncidentDetailModal({ incident, onClose, onOpenInSurveillance }) {
  if (!incident) return null;

  const isAccident = incident.is_accident;
  const screenshotSrc = mediaUrl(incident.screenshot_url);
  const pdfHref = mediaUrl(incident.pdf_report_url);
  const videoSrc = mediaUrl(incident.video_url);

  const alertSteps = [
    {
      title: "Frame Evidence Captured",
      done: Boolean(incident.screenshot_url),
      detail: incident.screenshot || "N/A",
    },
    {
      title: "PDF Report Compiled",
      done: Boolean(incident.pdf_report_url),
      detail: incident.pdf_report || "N/A",
    },
    {
      title: "Twilio WhatsApp Dispatch",
      done: ["sent", "delivered", "read", "queued", "accepted"].includes(incident.alert_status),
      failed: ["failed", "undelivered"].includes(incident.alert_status),
      detail: `Status: ${incident.alert_status || "not_triggered"}${
        incident.alert_sid ? ` · SID: ${incident.alert_sid}` : ""
      }`,
    },
  ];

  return (
    <div className="rg-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="rg-modal" onClick={(e) => e.stopPropagation()}>
        <div className="rg-card-head" style={{ marginBottom: 18 }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="rg-badge cyan rg-mono">{incident.incident_code}</span>
              <span className={`rg-badge ${isAccident ? "red" : "green"}`}>
                {isAccident ? <LuTriangleAlert size={12} /> : <LuCircleCheck size={12} />}
                {incident.status}
              </span>
            </div>
            <h2 style={{ fontFamily: "var(--font-display)", fontSize: 20, marginTop: 8 }}>
              {incident.filename}
            </h2>
            <p style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
              Recorded at <span className="rg-mono">{incident.created_at}</span>
            </p>
          </div>

          <button
            type="button"
            className="rg-btn rg-btn-sm"
            onClick={onClose}
            aria-label="Close detail modal"
          >
            <LuX size={16} />
          </button>
        </div>

        <div className="rg-grid-2" style={{ marginBottom: 18 }}>
          <div>
            <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginBottom: 6 }}>
              Captured Evidence Frame
            </div>
            <div className="rg-preview-frame">
              {screenshotSrc ? (
                <img src={screenshotSrc} alt={`Evidence for ${incident.incident_code}`} />
              ) : (
                <div style={{ padding: 30, textAlign: "center", color: "var(--text-muted)" }}>
                  No screenshot available
                </div>
              )}
            </div>

            {videoSrc && (
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginBottom: 6 }}>
                  Source Footage Preview
                </div>
                <video
                  controls
                  src={videoSrc}
                  style={{
                    width: "100%",
                    borderRadius: 10,
                    border: "1px solid var(--border-subtle)",
                    background: "#05080E",
                    maxHeight: 210,
                  }}
                />
              </div>
            )}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div className="rg-card" style={{ padding: 14 }}>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 8 }}>
                Detection Telemetry
              </div>
              <div className="rg-grid-2" style={{ gap: 10 }}>
                <div className="rg-tel-cell">
                  <div className="rg-tel-k">Recorded Confidence</div>
                  <div className="rg-tel-v" style={{ color: "var(--cyan)", fontSize: 18 }}>
                    {Number(incident.confidence || 0).toFixed(2)}%
                  </div>
                </div>
                <div className="rg-tel-cell">
                  <div className="rg-tel-k">Alert State</div>
                  <div className="rg-tel-v" style={{ textTransform: "uppercase" }}>
                    {incident.alert_status || "not_triggered"}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: 12 }}>
                <div className="rg-tel-k" style={{ marginBottom: 6 }}>
                  YOLOv8n Vehicles Detected
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {incident.vehicles?.length ? (
                    incident.vehicles.map((v) => (
                      <span key={v} className="rg-badge cyan">
                        {v}
                      </span>
                    ))
                  ) : (
                    <span className="rg-badge muted">None recorded on sampled frame</span>
                  )}
                </div>
              </div>
            </div>

            <div className="rg-card" style={{ padding: 14 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                  fontSize: 12.5,
                  fontWeight: 700,
                  marginBottom: 10,
                }}
              >
                <LuMessageSquare size={14} style={{ color: "var(--cyan)" }} />
                Emergency Response Pipeline
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {alertSteps.map((s) => (
                  <div key={s.title} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                    <span
                      className={`rg-dot ${s.failed ? "err" : s.done ? "ok" : "warn"}`}
                      style={{ marginTop: 6 }}
                    />
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>{s.title}</div>
                      <div className="rg-mono" style={{ fontSize: 11, color: "var(--text-secondary)" }}>
                        {s.detail}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {incident.alert_error && (
                <div
                  style={{
                    marginTop: 10,
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: "var(--red-soft)",
                    border: "1px solid var(--red-border)",
                    fontSize: 11.5,
                    color: "#FFB3BA",
                  }}
                >
                  {incident.alert_error}
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: "auto" }}>
              {pdfHref && (
                <a
                  href={pdfHref}
                  target="_blank"
                  rel="noreferrer"
                  className="rg-btn rg-btn-primary"
                >
                  <LuDownload size={15} />
                  Open PDF Report
                </a>
              )}
              {incident.video_available && onOpenInSurveillance && (
                <button
                  type="button"
                  className="rg-btn"
                  onClick={() => {
                    onOpenInSurveillance(incident);
                    onClose();
                  }}
                >
                  <LuVideo size={15} />
                  Inspect in Live Surveillance
                </button>
              )}
              <span className="rg-badge muted" style={{ marginLeft: "auto" }}>
                <LuClock size={12} />
                SQLite Row #{incident.id}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}


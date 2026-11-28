import { useEffect, useState } from "react";
import { LuCpu, LuLayers, LuCircleCheck, LuInfo } from "react-icons/lu";
import { api } from "../api/client";

export default function ModelInformation() {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getModelInfo()
      .then((res) => {
        setInfo(res);
        setError("");
      })
      .catch((err) => setError(err.message || "Failed to load model information"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="rg-grid-2">
        <div className="rg-skeleton" style={{ height: 220 }} />
        <div className="rg-skeleton" style={{ height: 220 }} />
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="rg-card" style={{ borderColor: "var(--red-border)" }}>
        <strong>Model Information Unavailable:</strong> {error || "Backend did not return model specs."}
      </div>
    );
  }

  const accModel = info?.accident_model || {};
  const vehModel = info?.vehicle_model || {};
  const runtime = info?.runtime || {};
  const measured = info?.measured_database_stats || {};
  const docs = info?.documented_benchmarks || {};

  return (
    <div>
      <div className="rg-page-header">
        <div>
          <h1 className="rg-page-title">Model Information</h1>
          <p className="rg-page-desc">
            Live YOLOv8 runtime configuration, loaded weight metadata, and documented training benchmarks.
          </p>
        </div>
        <span className="rg-badge cyan rg-mono">
          <LuCpu size={13} />
          Device: {runtime.device || "unknown"} · PyTorch {runtime.pytorch_version || "—"}
        </span>
      </div>

      {/* Live Model Cards */}
      <div className="rg-grid-2" style={{ marginBottom: 16 }}>
        <div className="rg-card">
          <div className="rg-card-head">
            <div className="rg-card-title">
              <LuLayers size={16} style={{ color: "var(--cyan)" }} />
              {accModel.name || "Custom YOLOv8 Model"}
            </div>
            <span className={`rg-badge ${accModel.weights_exists ? "green" : "red"}`}>
              <LuCircleCheck size={12} />
              {accModel.weights_exists ? "Loaded" : "Missing"}
            </span>
          </div>

          <div className="rg-grid-2" style={{ gap: 10, marginBottom: 12 }}>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Weights Path</div>
              <div className="rg-tel-v" style={{ fontSize: 12 }}>{accModel.weights_path}</div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Task &amp; Size</div>
              <div className="rg-tel-v" style={{ fontSize: 12 }}>
                {accModel.task} · {accModel.weights_size_mb} MB
              </div>
            </div>
          </div>

          <div className="rg-tel-k" style={{ marginBottom: 6 }}>Configured Output Classes</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
            {Object.entries(accModel.classes || {}).map(([id, name]) => (
              <span key={id} className="rg-badge cyan rg-mono">
                {id}: {name}
              </span>
            ))}
          </div>

          <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.55 }}>
            <LuInfo size={13} style={{ marginRight: 5, verticalAlign: "text-bottom", color: "var(--cyan)" }} />
            {accModel.inference_note}
          </div>
        </div>

        <div className="rg-card">
          <div className="rg-card-head">
            <div className="rg-card-title">
              <LuLayers size={16} style={{ color: "var(--green)" }} />
              {vehModel.name || "YOLOv8n Vehicle Detector"}
            </div>
            <span className={`rg-badge ${vehModel.weights_exists ? "green" : "red"}`}>
              <LuCircleCheck size={12} />
              {vehModel.weights_exists ? "Loaded" : "Missing"}
            </span>
          </div>

          <div className="rg-grid-2" style={{ gap: 10, marginBottom: 12 }}>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Weights Path</div>
              <div className="rg-tel-v" style={{ fontSize: 12 }}>{vehModel.weights_path}</div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Task &amp; Size</div>
              <div className="rg-tel-v" style={{ fontSize: 12 }}>
                {vehModel.task} · {vehModel.weights_size_mb} MB ({vehModel.total_coco_classes} COCO)
              </div>
            </div>
          </div>

          <div className="rg-tel-k" style={{ marginBottom: 6 }}>Filtered Transportation Classes</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
            {Object.entries(vehModel.filtered_classes || {}).map(([id, name]) => (
              <span key={id} className="rg-badge green rg-mono">
                COCO {id}: {name}
              </span>
            ))}
          </div>

          <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            Input Resolution: <strong className="rg-mono">{runtime.input_resolution}</strong> · Default Threshold:{" "}
            <strong className="rg-mono">{runtime.default_conf_threshold}</strong>
          </div>
        </div>
      </div>

      {/* Measured vs Documented */}
      <div className="rg-grid-2">
        <div className="rg-card">
          <div className="rg-card-head">
            <div className="rg-card-title">Measured Production Database Metrics</div>
            <span className="rg-badge green">Live SQLite</span>
          </div>
          <div className="rg-grid-3">
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Total Analyzed</div>
              <div className="rg-tel-v" style={{ fontSize: 20 }}>{measured.total_analyzed_records ?? 0}</div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Accidents Logged</div>
              <div className="rg-tel-v" style={{ fontSize: 20, color: "var(--red)" }}>
                {measured.accidents_detected ?? 0}
              </div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Avg Recorded Conf.</div>
              <div className="rg-tel-v" style={{ fontSize: 20, color: "var(--cyan)" }}>
                {measured.avg_recorded_confidence ?? 0}%
              </div>
            </div>
          </div>
        </div>

        <div className="rg-card">
          <div className="rg-card-head">
            <div className="rg-card-title">Documented Evaluation Benchmarks</div>
            <span className="rg-badge amber">README Reference</span>
          </div>
          <div className="rg-grid-4" style={{ gap: 8 }}>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Precision</div>
              <div className="rg-tel-v">{docs.precision}</div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Recall</div>
              <div className="rg-tel-v">{docs.recall}</div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">mAP@0.5</div>
              <div className="rg-tel-v" style={{ color: "var(--cyan)" }}>{docs.map_50}</div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Dataset</div>
              <div className="rg-tel-v">{docs.dataset_total_images} imgs</div>
            </div>
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 10 }}>
            Source: {docs.source} · {docs.inference_speed_note} · Train: {docs.dataset_train_images} / Val:{" "}
            {docs.dataset_val_images}
          </div>
        </div>
      </div>
    </div>
  );
}


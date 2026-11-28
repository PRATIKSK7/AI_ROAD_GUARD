import { useState } from "react";
import { LuRefreshCw, LuCheck, LuServer, LuDatabase, LuCloud, LuMessageSquare } from "react-icons/lu";
import { getApiBaseUrl, setApiBaseUrl, api } from "../api/client";

export default function SettingsPage({ systemHealth, onRefreshAll, onToast }) {
  const [apiUrl, setApiUrl] = useState(getApiBaseUrl());
  const [testing, setTesting] = useState(false);

  const handleSaveEndpoint = async (e) => {
    e.preventDefault();
    setApiBaseUrl(apiUrl);
    setTesting(true);
    try {
      await api.getSystemHealth();
      await onRefreshAll();
      onToast?.({
        variant: "green",
        title: "Backend connection verified",
        message: `Connected to ${getApiBaseUrl()}`,
      });
    } catch (err) {
      await onRefreshAll();
      onToast?.({
        variant: "red",
        title: "Connection failed",
        message: err.message,
      });
    } finally {
      setTesting(false);
    }
  };

  const resetEndpoint = () => {
    setApiBaseUrl("");
    const def = getApiBaseUrl();
    setApiUrl(def);
    onRefreshAll();
  };

  return (
    <div>
      <div className="rg-page-header">
        <div>
          <h1 className="rg-page-title">Settings &amp; Connectivity Diagnostics</h1>
          <p className="rg-page-desc">
            Configure frontend API routing and inspect real backend, database, Cloudinary, and Twilio integration status.
          </p>
        </div>
        <button type="button" className="rg-btn" onClick={onRefreshAll}>
          <LuRefreshCw size={15} />
          Refresh Health Check
        </button>
      </div>

      <div className="rg-grid-2" style={{ marginBottom: 16 }}>
        <form className="rg-card" onSubmit={handleSaveEndpoint}>
          <div className="rg-card-head">
            <div className="rg-card-title">
              <LuServer size={16} style={{ color: "var(--cyan)" }} />
              FastAPI Endpoint Configuration
            </div>
            <span className={`rg-badge ${systemHealth?.backend?.status === "online" ? "green" : "red"}`}>
              {systemHealth?.backend?.status || "unknown"}
            </span>
          </div>

          <label style={{ display: "block", fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 6 }}>
            Backend Base URL
          </label>
          <input
            type="url"
            className="rg-input"
            style={{ width: "100%", marginBottom: 12 }}
            value={apiUrl}
            onChange={(e) => setApiUrl(e.target.value)}
            placeholder="http://127.0.0.1:8000"
          />

          <div style={{ display: "flex", gap: 10 }}>
            <button type="submit" className="rg-btn rg-btn-primary" disabled={testing}>
              <LuCheck size={14} />
              {testing ? "Testing…" : "Save & Verify"}
            </button>
            <button type="button" className="rg-btn" onClick={resetEndpoint}>
              Reset Default
            </button>
          </div>
        </form>

        <div className="rg-card">
          <div className="rg-card-head">
            <div className="rg-card-title">
              <LuDatabase size={16} style={{ color: "var(--green)" }} />
              Database &amp; Storage State
            </div>
            <span className={`rg-badge ${systemHealth?.database?.status === "connected" ? "green" : "red"}`}>
              {systemHealth?.database?.status || "offline"}
            </span>
          </div>

          <div className="rg-grid-2" style={{ gap: 10 }}>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Engine</div>
              <div className="rg-tel-v">{systemHealth?.database?.engine || "SQLite"}</div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Total Records</div>
              <div className="rg-tel-v">{systemHealth?.database?.total_records ?? 0}</div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Accident Model</div>
              <div className="rg-tel-v" style={{ fontSize: 12 }}>
                {systemHealth?.models?.accident_model?.loaded ? "Loaded" : "Offline"}
              </div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Vehicle Detector</div>
              <div className="rg-tel-v" style={{ fontSize: 12 }}>
                {systemHealth?.models?.vehicle_model?.loaded ? "Loaded" : "Offline"}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="rg-grid-2">
        <div className="rg-card">
          <div className="rg-card-head">
            <div className="rg-card-title">
              <LuCloud size={16} style={{ color: "var(--cyan)" }} />
              Cloudinary Media Integration
            </div>
            <span className={`rg-badge ${systemHealth?.cloudinary?.configured ? "green" : "amber"}`}>
              {systemHealth?.cloudinary?.status || "unknown"}
            </span>
          </div>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.6 }}>
            {systemHealth?.cloudinary?.configured
              ? "Cloudinary environment variables (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET) are detected on the backend."
              : "Cloudinary credentials are not set in the current backend environment. Configure .env variables on the backend server to enable cloud evidence upload."}
          </p>
        </div>

        <div className="rg-card">
          <div className="rg-card-head">
            <div className="rg-card-title">
              <LuMessageSquare size={16} style={{ color: "var(--amber)" }} />
              Twilio WhatsApp Alert Integration
            </div>
            <span className={`rg-badge ${systemHealth?.twilio?.configured ? "green" : "amber"}`}>
              {systemHealth?.twilio?.status || "unknown"}
            </span>
          </div>
          <p style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.6 }}>
            {systemHealth?.twilio?.configured
              ? "Twilio credentials are configured on the backend. Approved template SID: " +
                (systemHealth?.twilio?.template_configured ? "Configured" : "Free-form mode") +
                "."
              : "Twilio credentials (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM, TWILIO_WHATSAPP_TO) are not set. Alerts safely skip without failing inference."}
          </p>
        </div>
      </div>
    </div>
  );
}


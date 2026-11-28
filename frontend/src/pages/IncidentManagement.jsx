import { useMemo, useState } from "react";
import {
  LuTriangleAlert,
  LuCircleCheck,
  LuMessageSquare,
  LuDownload,
  LuEye,
  LuSearch,
} from "react-icons/lu";
import { mediaUrl } from "../api/client";

export default function IncidentManagement({
  incidents,
  systemHealth,
  globalSearch,
  onSelectIncident,
}) {
  const [tab, setTab] = useState("incidents"); // incidents | notifications
  const [localSearch, setLocalSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [alertFilter, setAlertFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");

  const query = (localSearch || globalSearch || "").trim().toLowerCase();

  const filtered = useMemo(() => {
    const list = (incidents || []).filter((item) => {
      if (query) {
        const hay = [
          item.incident_code,
          item.filename,
          item.status,
          item.alert_status,
          item.alert_sid,
          ...(item.vehicles || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (statusFilter === "accident" && !item.is_accident) return false;
      if (statusFilter === "clear" && item.is_accident) return false;

      const sentSet = new Set(["queued", "accepted", "sending", "sent", "delivered", "read"]);
      if (alertFilter === "sent" && !sentSet.has(item.alert_status)) return false;
      if (alertFilter === "failed" && !["failed", "undelivered"].includes(item.alert_status)) return false;
      if (alertFilter === "not_triggered" && !["not_triggered", "skipped", null, undefined].includes(item.alert_status)) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "oldest") sorted.sort((a, b) => a.id - b.id);
    else if (sortBy === "confidence_desc") sorted.sort((a, b) => b.confidence - a.confidence);
    else if (sortBy === "confidence_asc") sorted.sort((a, b) => a.confidence - b.confidence);
    else sorted.sort((a, b) => b.id - a.id);
    return sorted;
  }, [incidents, query, statusFilter, alertFilter, sortBy]);

  const alertEvents = useMemo(
    () => (incidents || []).filter((i) => i.is_accident || i.alert_status !== "not_triggered"),
    [incidents]
  );

  const alertBreakdown = systemHealth?.twilio?.alert_breakdown || {};

  return (
    <div>
      <div className="rg-page-header">
        <div>
          <h1 className="rg-page-title">Incident Management &amp; Emergency Response</h1>
          <p className="rg-page-desc">
            Inspect historical detection logs, evidence artifacts, and Twilio WhatsApp emergency alert dispatches.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className={`rg-btn ${tab === "incidents" ? "rg-btn-primary" : ""}`}
            onClick={() => setTab("incidents")}
          >
            <LuTriangleAlert size={15} />
            Incident Log ({filtered.length})
          </button>
          <button
            type="button"
            className={`rg-btn ${tab === "notifications" ? "rg-btn-primary" : ""}`}
            onClick={() => setTab("notifications")}
          >
            <LuMessageSquare size={15} />
            Emergency Notifications ({alertEvents.length})
          </button>
        </div>
      </div>

      {tab === "incidents" ? (
        <div className="rg-card">
          {/* Filters */}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 16 }}>
            <div style={{ position: "relative", flex: 1, minWidth: 220 }}>
              <LuSearch
                size={15}
                style={{
                  position: "absolute",
                  left: 11,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-secondary)",
                }}
              />
              <input
                type="search"
                className="rg-input"
                style={{ width: "100%", paddingLeft: 34 }}
                placeholder="Filter by ID, filename, vehicle, or SID…"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
              />
            </div>

            <select className="rg-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">All Detection Statuses</option>
              <option value="accident">Accident Detected</option>
              <option value="clear">No Accident Detected</option>
            </select>

            <select className="rg-select" value={alertFilter} onChange={(e) => setAlertFilter(e.target.value)}>
              <option value="all">All Alert States</option>
              <option value="sent">Sent / Delivered / Read</option>
              <option value="failed">Failed / Undelivered</option>
              <option value="not_triggered">Not Triggered / Skipped</option>
            </select>

            <select className="rg-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="confidence_desc">Confidence High → Low</option>
              <option value="confidence_asc">Confidence Low → High</option>
            </select>
          </div>

          {/* Table */}
          <div className="rg-table-wrap">
            <table className="rg-table">
              <thead>
                <tr>
                  <th>Incident ID</th>
                  <th>Evidence</th>
                  <th>Source Footage</th>
                  <th>Detection Status</th>
                  <th>Confidence</th>
                  <th>Vehicles</th>
                  <th>Notification</th>
                  <th>Timestamp</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inc) => (
                  <tr key={inc.id}>
                    <td className="rg-mono" style={{ fontWeight: 700, color: "var(--cyan)" }}>
                      {inc.incident_code}
                    </td>
                    <td>
                      {inc.screenshot_url ? (
                        <img
                          src={mediaUrl(inc.screenshot_url)}
                          alt={inc.filename}
                          style={{
                            width: 64,
                            height: 40,
                            objectFit: "cover",
                            borderRadius: 6,
                            border: "1px solid var(--border-subtle)",
                          }}
                        />
                      ) : (
                        <span className="rg-badge muted">None</span>
                      )}
                    </td>
                    <td style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {inc.filename}
                    </td>
                    <td>
                      <span className={`rg-badge ${inc.is_accident ? "red" : "green"}`}>
                        {inc.is_accident ? <LuTriangleAlert size={11} /> : <LuCircleCheck size={11} />}
                        {inc.status}
                      </span>
                    </td>
                    <td className="rg-mono">{Number(inc.confidence || 0).toFixed(1)}%</td>
                    <td>
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                        {inc.vehicles?.length ? (
                          inc.vehicles.map((v) => (
                            <span key={v} className="rg-badge cyan">
                              {v}
                            </span>
                          ))
                        ) : (
                          <span style={{ color: "var(--text-muted)" }}>—</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`rg-badge ${
                          ["delivered", "read", "sent"].includes(inc.alert_status)
                            ? "green"
                            : ["failed", "undelivered"].includes(inc.alert_status)
                            ? "red"
                            : "amber"
                        }`}
                      >
                        {inc.alert_status}
                      </span>
                    </td>
                    <td className="rg-mono" style={{ fontSize: 11.5, color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
                      {inc.created_at}
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="rg-btn rg-btn-sm"
                          onClick={() => onSelectIncident(inc)}
                        >
                          <LuEye size={13} />
                          Details
                        </button>
                        {inc.pdf_report_url && (
                          <a
                            href={mediaUrl(inc.pdf_report_url)}
                            target="_blank"
                            rel="noreferrer"
                            className="rg-btn rg-btn-sm"
                            title="Open PDF Report"
                          >
                            <LuDownload size={13} />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={9} style={{ textAlign: "center", padding: 30, color: "var(--text-secondary)" }}>
                      No matching incident records found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Twilio Status Summary */}
          <div className="rg-grid-4">
            <div className="rg-card">
              <div className="rg-tel-k">Twilio Configuration</div>
              <div className="rg-kpi-val" style={{ fontSize: 20, marginTop: 6, color: systemHealth?.twilio?.configured ? "var(--green)" : "var(--amber)" }}>
                {systemHealth?.twilio?.configured ? "Configured" : "Not Configured"}
              </div>
              <div className="rg-kpi-sub">
                Credentials read from backend environment
              </div>
            </div>
            <div className="rg-card">
              <div className="rg-tel-k">Delivered / Read</div>
              <div className="rg-kpi-val" style={{ marginTop: 6, color: "var(--green)" }}>
                {(alertBreakdown.delivered || 0) + (alertBreakdown.read || 0)}
              </div>
              <div className="rg-kpi-sub">
                Delivered: {alertBreakdown.delivered || 0} · Read: {alertBreakdown.read || 0}
              </div>
            </div>
            <div className="rg-card">
              <div className="rg-tel-k">Failed / Undelivered</div>
              <div className="rg-kpi-val" style={{ marginTop: 6, color: "var(--red)" }}>
                {(alertBreakdown.failed || 0) + (alertBreakdown.undelivered || 0)}
              </div>
              <div className="rg-kpi-sub">
                Failed: {alertBreakdown.failed || 0} · Undelivered: {alertBreakdown.undelivered || 0}
              </div>
            </div>
            <div className="rg-card">
              <div className="rg-tel-k">Cloudinary Media</div>
              <div className="rg-kpi-val" style={{ fontSize: 20, marginTop: 6, color: systemHealth?.cloudinary?.configured ? "var(--cyan)" : "var(--amber)" }}>
                {systemHealth?.cloudinary?.configured ? "Configured" : "Not Configured"}
              </div>
              <div className="rg-kpi-sub">Required for WhatsApp media URL</div>
            </div>
          </div>

          {/* Visual Response Timeline */}
          <div className="rg-card">
            <div className="rg-card-head">
              <div>
                <div className="rg-card-title">Emergency Response Timeline</div>
                <div className="rg-card-sub">
                  Actual Twilio WhatsApp dispatch logs recorded in accidents.db
                </div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {alertEvents.map((ev) => {
                const isFailed = ["failed", "undelivered"].includes(ev.alert_status);
                const isSent = ["sent", "delivered", "read", "queued", "accepted"].includes(ev.alert_status);
                return (
                  <div
                    key={ev.id}
                    style={{
                      display: "flex",
                      gap: 14,
                      padding: "12px 14px",
                      borderRadius: 12,
                      background: "rgba(17,25,37,0.78)",
                      border: `1px solid ${isFailed ? "var(--red-border)" : "var(--border-subtle)"}`,
                      borderLeft: `4px solid ${isFailed ? "var(--red)" : isSent ? "var(--green)" : "var(--amber)"}`,
                      alignItems: "center",
                      flexWrap: "wrap",
                    }}
                  >
                    {ev.screenshot_url && (
                      <img
                        src={mediaUrl(ev.screenshot_url)}
                        alt={ev.filename}
                        className="rg-feed-thumb"
                      />
                    )}
                    <div style={{ flex: 1, minWidth: 220 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span className="rg-badge cyan rg-mono">{ev.incident_code}</span>
                        <strong>{ev.filename}</strong>
                        <span className={`rg-badge ${isFailed ? "red" : isSent ? "green" : "amber"}`}>
                          {ev.alert_status}
                        </span>
                      </div>
                      <div className="rg-mono" style={{ fontSize: 11.5, color: "var(--text-secondary)", marginTop: 4 }}>
                        {ev.created_at} · Confidence: {ev.confidence}% · Vehicles: {ev.vehicles?.join(", ") || "None"}
                        {ev.alert_sid ? ` · SID: ${ev.alert_sid}` : ""}
                      </div>
                      {ev.alert_error && (
                        <div style={{ fontSize: 12, color: "#FFB3BA", marginTop: 4 }}>
                          {ev.alert_error}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="rg-btn rg-btn-sm"
                      onClick={() => onSelectIncident(ev)}
                    >
                      Inspect
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


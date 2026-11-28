import { useMemo, useState } from "react";
import { LuFileText, LuDownload, LuSearch, LuFileSpreadsheet, LuExternalLink } from "react-icons/lu";
import { api, mediaUrl } from "../api/client";

export default function ReportsAnalytics({ incidents, analytics }) {
  const [search, setSearch] = useState("");
  const summary = analytics?.summary || {};

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (incidents || []).filter((inc) => {
      if (!inc.pdf_report_url) return false;
      if (!q) return true;
      return `${inc.incident_code} ${inc.filename} ${inc.status}`.toLowerCase().includes(q);
    });
  }, [incidents, search]);

  const exportCsv = () => {
    const headers = [
      "Incident Code",
      "Filename",
      "Status",
      "Confidence (%)",
      "Vehicles",
      "Alert Status",
      "Alert SID",
      "Timestamp",
    ];
    const rows = (incidents || []).map((i) => [
      i.incident_code,
      `"${(i.filename || "").replace(/"/g, '""')}"`,
      `"${i.status}"`,
      i.confidence,
      `"${(i.vehicles || []).join("; ")}"`,
      i.alert_status,
      i.alert_sid || "",
      i.created_at,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ai_road_guard_incidents.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="rg-page-header">
        <div>
          <h1 className="rg-page-title">Reports &amp; Analytics</h1>
          <p className="rg-page-desc">
            Download generated ReportLab incident PDF dossiers, export CSV logs, or compile a live system summary PDF.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button type="button" className="rg-btn" onClick={exportCsv}>
            <LuFileSpreadsheet size={15} />
            Export CSV Ledger
          </button>
          <a
            href={api.getSummaryPdfUrl()}
            target="_blank"
            rel="noreferrer"
            className="rg-btn rg-btn-primary"
          >
            <LuDownload size={15} />
            Generate Live Summary PDF
          </a>
        </div>
      </div>

      {/* Report Executive Overview */}
      <div className="rg-grid-4" style={{ marginBottom: 16 }}>
        <div className="rg-card">
          <div className="rg-tel-k">Available PDF Reports</div>
          <div className="rg-kpi-val" style={{ marginTop: 6, color: "var(--cyan)" }}>
            {filtered.length}
          </div>
          <div className="rg-kpi-sub">Stored in backend/reports/</div>
        </div>
        <div className="rg-card">
          <div className="rg-tel-k">Accidents Logged</div>
          <div className="rg-kpi-val" style={{ marginTop: 6, color: "var(--red)" }}>
            {summary.accidents_detected ?? 0}
          </div>
          <div className="rg-kpi-sub">Out of {summary.total_records ?? 0} total runs</div>
        </div>
        <div className="rg-card">
          <div className="rg-tel-k">Alerts Dispatched</div>
          <div className="rg-kpi-val" style={{ marginTop: 6, color: "var(--green)" }}>
            {summary.total_alerts_sent ?? 0}
          </div>
          <div className="rg-kpi-sub">Failed: {summary.failed_alerts ?? 0}</div>
        </div>
        <div className="rg-card">
          <div className="rg-tel-k">Mean Non-Zero Conf.</div>
          <div className="rg-kpi-val" style={{ marginTop: 6 }}>
            {summary.avg_confidence ?? 0}%
          </div>
          <div className="rg-kpi-sub">Verified DB aggregate</div>
        </div>
      </div>

      <div className="rg-card">
        <div className="rg-card-head">
          <div className="rg-card-title">
            <LuFileText size={16} style={{ color: "var(--cyan)" }} />
            Incident PDF Archive
          </div>
          <div style={{ position: "relative", width: 290, maxWidth: "100%" }}>
            <LuSearch
              size={14}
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
              style={{ width: "100%", paddingLeft: 32 }}
              placeholder="Search report by ID or filename…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="rg-table-wrap">
          <table className="rg-table">
            <thead>
              <tr>
                <th>Incident</th>
                <th>Report File</th>
                <th>Detection Status</th>
                <th>Confidence</th>
                <th>Vehicles</th>
                <th>Created At</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: "center", padding: 28, color: "var(--text-secondary)" }}>
                    No PDF reports match the current filter.
                  </td>
                </tr>
              )}
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td className="rg-mono" style={{ color: "var(--cyan)", fontWeight: 700 }}>
                    {r.incident_code}
                  </td>
                  <td className="rg-mono" style={{ fontSize: 12 }}>{r.pdf_report}</td>
                  <td>
                    <span className={`rg-badge ${r.is_accident ? "red" : "green"}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="rg-mono">{r.confidence}%</td>
                  <td>{r.vehicles?.join(", ") || "—"}</td>
                  <td className="rg-mono" style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>
                    {r.created_at}
                  </td>
                  <td>
                    <a
                      href={mediaUrl(r.pdf_report_url)}
                      target="_blank"
                      rel="noreferrer"
                      className="rg-btn rg-btn-sm rg-btn-primary"
                    >
                      <LuExternalLink size={13} />
                      Open PDF
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}


import { useMemo, useState } from "react";
import { LuSearch, LuEye, LuDownload, LuImage } from "react-icons/lu";
import { mediaUrl } from "../api/client";

export default function EvidenceArchive({ incidents, globalSearch, onSelectIncident }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const q = (search || globalSearch || "").trim().toLowerCase();

  const items = useMemo(() => {
    return (incidents || []).filter((inc) => {
      if (!inc.screenshot_url) return false;
      if (filter === "accident" && !inc.is_accident) return false;
      if (filter === "clear" && inc.is_accident) return false;
      if (q) {
        const hay = `${inc.incident_code} ${inc.filename} ${inc.status} ${(inc.vehicles || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [incidents, q, filter]);

  return (
    <div>
      <div className="rg-page-header">
        <div>
          <h1 className="rg-page-title">Evidence Archive</h1>
          <p className="rg-page-desc">
            Visual repository of all captured road surveillance frames stored in backend/screenshots and indexed in SQLite.
          </p>
        </div>
        <span className="rg-badge cyan rg-mono">
          <LuImage size={13} />
          {items.length} Archived Frames
        </span>
      </div>

      <div className="rg-card" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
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
              placeholder="Search evidence by incident code, filename, or vehicle…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="rg-select" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All Captured Evidence</option>
            <option value="accident">Accident Frames Only</option>
            <option value="clear">Clear Frames Only</option>
          </select>
        </div>
      </div>

      <div className="rg-grid-3">
        {items.length === 0 && (
          <div className="rg-card" style={{ gridColumn: "1 / -1", textAlign: "center", padding: 36, color: "var(--text-secondary)" }}>
            No archived evidence frames match the current search or filter.
          </div>
        )}
        {items.map((item) => (
          <div key={item.id} className="rg-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="rg-preview-frame" style={{ cursor: "pointer" }} onClick={() => onSelectIncident(item)}>
              <img src={mediaUrl(item.screenshot_url)} alt={item.filename} loading="lazy" />
              <div className="rg-hud-overlay">
                <div className="rg-hud-tag" style={{ top: 8, left: 8 }}>
                  {item.incident_code}
                </div>
                <div
                  className="rg-hud-tag"
                  style={{
                    top: 8,
                    right: 8,
                    borderColor: item.is_accident ? "var(--red-border)" : "var(--green-border)",
                    color: item.is_accident ? "#FF8E99" : "#20D6A1",
                  }}
                >
                  {item.is_accident ? "ACCIDENT" : "CLEAR"}
                </div>
              </div>
            </div>

            <div>
              <div style={{ fontWeight: 700, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {item.filename}
              </div>
              <div className="rg-mono" style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>
                {item.created_at} · {item.confidence}%
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
              {item.vehicles?.length ? (
                item.vehicles.map((v) => (
                  <span key={v} className="rg-badge cyan">
                    {v}
                  </span>
                ))
              ) : (
                <span className="rg-badge muted">No vehicle tags</span>
              )}
            </div>

            <div style={{ display: "flex", gap: 8, marginTop: "auto" }}>
              <button
                type="button"
                className="rg-btn rg-btn-sm rg-btn-primary"
                style={{ flex: 1 }}
                onClick={() => onSelectIncident(item)}
              >
                <LuEye size={13} />
                Preview
              </button>
              {item.pdf_report_url && (
                <a
                  href={mediaUrl(item.pdf_report_url)}
                  target="_blank"
                  rel="noreferrer"
                  className="rg-btn rg-btn-sm"
                >
                  <LuDownload size={13} />
                  PDF
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


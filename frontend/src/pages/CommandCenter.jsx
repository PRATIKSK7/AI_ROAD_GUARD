import { useEffect, useState } from "react";
import {
  LuTriangleAlert,
  LuBellRing,
  LuCar,
  LuFilm,
  LuSend,
  LuVideo,
  LuScanLine,
  LuArrowRight,
  LuShieldCheck,
  LuEye,
} from "react-icons/lu";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import Sparkline from "../components/Sparkline";
import { api, mediaUrl } from "../api/client";
import heroHighway from "../assets/road-guard/hero-highway-cctv.jpg";
import vehiclePerception from "../assets/road-guard/vehicle-perception.jpg";
import smartCitySkyline from "../assets/road-guard/smart-city-skyline.jpg";

const VEHICLE_COLORS = ["#00C8FF", "#FFB020", "#7C6BFF", "#20D6A1", "#FF3B4F"];

function HealthGauge({ label, sub, active, pct, color }) {
  const radius = 26;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (pct / 100) * circ;
  return (
    <div className="rg-health-node">
      <svg width="68" height="68" viewBox="0 0 68 68">
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="5"
        />
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          stroke={active ? color : "#5A677B"}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform="rotate(-90 34 34)"
        />
        <text
          x="34"
          y="37"
          textAnchor="middle"
          fill="#F3F6FC"
          fontSize="11.5"
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {active ? `${pct}%` : "OFF"}
        </text>
      </svg>
      <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 4 }}>{label}</div>
      <div style={{ fontSize: 11, color: active ? color : "var(--text-secondary)" }}>{sub}</div>
    </div>
  );
}

export default function CommandCenter({
  stats,
  analytics,
  systemHealth,
  incidents,
  loading,
  onNavigate,
  onSelectIncident,
  onOpenSurveillanceIncident,
}) {
  const [previewBoxes, setPreviewBoxes] = useState([]);
  const [showOverlay, setShowOverlay] = useState(true);

  const timeline = analytics?.daily_timeline || [];
  const vehicleDist = analytics?.vehicle_distribution || [];
  const latestIncident = stats?.latest_incident || incidents?.[0] || null;
  const recentFeed = (incidents || []).slice(0, 4);

  useEffect(() => {
    let cancelled = false;
    async function runPreviewDetection() {
      if (!latestIncident?.screenshot_url) {
        setPreviewBoxes([]);
        return;
      }
      try {
        const res = await fetch(mediaUrl(latestIncident.screenshot_url), {
          mode: "cors",
          cache: "no-store",
        });
        if (!res.ok) return;
        const blob = await res.blob();
        const det = await api.detectFrame(blob, 0.25);
        if (!cancelled) {
          setPreviewBoxes([
            ...(det.vehicle_detections || []).map((b) => ({ ...b, kind: "vehicle" })),
            ...(det.model_detections || []).slice(0, 3).map((b) => ({ ...b, kind: "model" })),
          ]);
        }
      } catch {
        if (!cancelled) setPreviewBoxes([]);
      }
    }
    runPreviewDetection();
    return () => {
      cancelled = true;
    };
  }, [latestIncident?.id, latestIncident?.screenshot_url]);

  const accSpark = timeline.map((d) => d.accidents);
  const totalSpark = timeline.map((d) => d.total);
  const alertSpark = timeline.map((d) => d.alerts);

  const kpis = [
    {
      label: "Total Incidents Detected",
      value: stats?.total_accidents ?? 0,
      sub: `${analytics?.summary?.accident_rate_pct ?? 0}% of analyzed clips`,
      accent: "red",
      color: "#FF3B4F",
      icon: LuTriangleAlert,
      spark: accSpark,
    },
    {
      label: "Failed / Pending Alerts",
      value: stats?.failed_alerts ?? 0,
      sub: `Latest: ${stats?.latest_alert_status || "none"}`,
      accent: "amber",
      color: "#FFB020",
      icon: LuBellRing,
      spark: accSpark,
    },
    {
      label: "Vehicles Detected",
      value: stats?.vehicles_detected_count ?? 0,
      sub: "Recorded frame appearances",
      accent: "cyan",
      color: "#00C8FF",
      icon: LuCar,
      spark: totalSpark,
    },
    {
      label: "Videos Analyzed",
      value: stats?.total_videos_analyzed ?? 0,
      sub: `${analytics?.summary?.unique_files_count ?? 0} unique sources`,
      accent: "green",
      color: "#20D6A1",
      icon: LuFilm,
      spark: totalSpark,
    },
    {
      label: "Emergency Notifications Sent",
      value: stats?.total_alerts ?? 0,
      sub: "Twilio WhatsApp dispatches",
      accent: "violet",
      color: "#7C6BFF",
      icon: LuSend,
      spark: alertSpark,
    },
  ];

  const healthNodes = [
    {
      label: "YOLOv8",
      sub: systemHealth?.models?.accident_model?.loaded ? "Ready" : "Offline",
      active: Boolean(systemHealth?.models?.accident_model?.loaded),
      pct: systemHealth?.models?.accident_model?.loaded ? 100 : 0,
      color: "#20D6A1",
    },
    {
      label: "Backend",
      sub: systemHealth?.backend?.status === "online" ? "Online" : "Offline",
      active: systemHealth?.backend?.status === "online",
      pct: systemHealth?.backend?.status === "online" ? 100 : 0,
      color: "#00C8FF",
    },
    {
      label: "Database",
      sub:
        systemHealth?.database?.status === "connected"
          ? `${systemHealth.database.total_records} rows`
          : "Offline",
      active: systemHealth?.database?.status === "connected",
      pct: systemHealth?.database?.status === "connected" ? 100 : 0,
      color: "#20D6A1",
    },
    {
      label: "Cloudinary",
      sub: systemHealth?.cloudinary?.configured ? "Configured" : "Not Set",
      active: Boolean(systemHealth?.cloudinary?.configured),
      pct: systemHealth?.cloudinary?.configured ? 100 : 0,
      color: "#00C8FF",
    },
    {
      label: "Twilio",
      sub: systemHealth?.twilio?.configured ? "Ready" : "Not Set",
      active: Boolean(systemHealth?.twilio?.configured),
      pct: systemHealth?.twilio?.configured ? 100 : 0,
      color: "#FFB020",
    },
  ];

  const totalVehAppearances = vehicleDist.reduce((acc, d) => acc + d.count, 0);

  return (
    <div>
      {/* Hero Banner */}
      <section className="rg-hero">
        <img src={heroHighway} alt="Intelligent Highway Surveillance" className="rg-hero-img" />
        <div className="rg-hero-overlay" />

        <div className="rg-hero-content">
          <div className="rg-hero-eyebrow">
            <span className="rg-dot cyan pulse" />
            AI ROAD GUARD · INTELLIGENT ROAD SAFETY PLATFORM
          </div>
          <h1 className="rg-hero-title">
            Intelligent <span>Road Surveillance</span>
          </h1>
          <p className="rg-hero-desc">
            AI-powered traffic monitoring, accident detection and automated emergency response.
          </p>
          <div className="rg-hero-actions">
            <button
              type="button"
              className="rg-btn rg-btn-primary"
              onClick={() => onNavigate("live-surveillance")}
            >
              <LuVideo size={16} />
              Open Live Surveillance
            </button>
            <button
              type="button"
              className="rg-btn"
              onClick={() => onNavigate("accident-detection")}
            >
              <LuScanLine size={16} />
              Analyze Road Footage
            </button>
          </div>
        </div>

        <div className="rg-hero-telemetry">
          <div className="rg-tel-head">
            <span>Live System Telemetry</span>
            <span className="rg-badge green" style={{ padding: "2px 7px", fontSize: 10 }}>
              {systemHealth?.backend?.status === "online" ? "ACTIVE" : "OFFLINE"}
            </span>
          </div>
          <div className="rg-tel-grid">
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Latest Conf.</div>
              <div className="rg-tel-v" style={{ color: "var(--cyan)" }}>
                {Number(stats?.latest_confidence ?? 0).toFixed(1)}%
              </div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Avg. Non-Zero</div>
              <div className="rg-tel-v">
                {Number(stats?.avg_confidence ?? 0).toFixed(1)}%
              </div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">Custom Model</div>
              <div className="rg-tel-v" style={{ fontSize: 11.5 }}>
                {systemHealth?.models?.accident_model?.task || "n/a"}
              </div>
            </div>
            <div className="rg-tel-cell">
              <div className="rg-tel-k">SQLite Rows</div>
              <div className="rg-tel-v">
                {systemHealth?.database?.total_records ?? 0}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="rg-kpi-grid" aria-label="Key Performance Indicators">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className={`rg-kpi-card ${kpi.accent}`}>
              <div className="rg-kpi-top">
                <span className="rg-kpi-label">{kpi.label}</span>
                <div className="rg-kpi-icon">
                  <Icon />
                </div>
              </div>
              <div className="rg-kpi-bottom">
                <div>
                  <div className="rg-kpi-val">
                    {loading ? "—" : kpi.value}
                  </div>
                  <div className="rg-kpi-sub">{kpi.sub}</div>
                </div>
                <Sparkline values={kpi.spark} color={kpi.color} />
              </div>
            </div>
          );
        })}
      </section>

      {/* Main 3-Column Row */}
      <section className="rg-cc-main-grid">
        {/* A. Live Surveillance Preview */}
        <div className="rg-card">
          <div className="rg-card-head">
            <div>
              <div className="rg-card-title">
                <LuVideo size={16} style={{ color: "var(--cyan)" }} />
                Surveillance Footage Preview
              </div>
              <div className="rg-card-sub">
                {latestIncident
                  ? `${latestIncident.incident_code} · ${latestIncident.filename}`
                  : "No analyzed footage available"}
              </div>
            </div>
            <button
              type="button"
              className="rg-btn rg-btn-sm"
              onClick={() => setShowOverlay((v) => !v)}
            >
              <LuEye size={13} />
              {showOverlay ? "HUD On" : "HUD Off"}
            </button>
          </div>

          <div className="rg-preview-frame">
            {latestIncident?.screenshot_url ? (
              <img
                src={mediaUrl(latestIncident.screenshot_url)}
                alt={latestIncident.filename}
                crossOrigin="anonymous"
              />
            ) : (
              <img src={vehiclePerception} alt="Surveillance standby" />
            )}

            {showOverlay && (
              <div className="rg-hud-overlay">
                {previewBoxes.map(
                  (box, idx) =>
                    box.norm_bbox && (
                      <div
                        key={`${box.label}-${idx}`}
                        style={{
                          position: "absolute",
                          left: `${box.norm_bbox[0] * 100}%`,
                          top: `${box.norm_bbox[1] * 100}%`,
                          width: `${(box.norm_bbox[2] - box.norm_bbox[0]) * 100}%`,
                          height: `${(box.norm_bbox[3] - box.norm_bbox[1]) * 100}%`,
                          border: `2px solid ${box.kind === "model" ? "#FF3B4F" : "#00C8FF"}`,
                          borderRadius: 4,
                          boxShadow:
                            box.kind === "model"
                              ? "0 0 12px rgba(255,59,79,0.45)"
                              : "0 0 10px rgba(0,200,255,0.35)",
                        }}
                      >
                        <span
                          style={{
                            position: "absolute",
                            top: -19,
                            left: -1,
                            background: box.kind === "model" ? "#FF3B4F" : "#00C8FF",
                            color: box.kind === "model" ? "#fff" : "#04121F",
                            fontSize: 9.5,
                            fontWeight: 700,
                            fontFamily: "var(--font-mono)",
                            padding: "1px 5px",
                            borderRadius: 3,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {box.label} {box.confidence}%
                        </span>
                      </div>
                    )
                )}

                <div className="rg-hud-tag" style={{ top: 10, left: 10 }}>
                  <span className="rg-dot cyan pulse" />
                  STORED FRAME · YOLOv8
                </div>
                <div className="rg-hud-tag" style={{ bottom: 10, left: 10 }}>
                  {latestIncident?.created_at || "Standby"}
                </div>
                <div className="rg-hud-tag" style={{ bottom: 10, right: 10 }}>
                  {previewBoxes.length} boxes detected
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 12,
              gap: 10,
            }}
          >
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {latestIncident?.vehicles?.length ? (
                latestIncident.vehicles.map((v) => (
                  <span key={v} className="rg-badge cyan">
                    {v}
                  </span>
                ))
              ) : (
                <span className="rg-badge muted">No vehicle tags saved</span>
              )}
            </div>
            <button
              type="button"
              className="rg-btn rg-btn-sm rg-btn-primary"
              onClick={() =>
                latestIncident && onOpenSurveillanceIncident
                  ? onOpenSurveillanceIncident(latestIncident)
                  : onNavigate("live-surveillance")
              }
            >
              Open Surveillance
              <LuArrowRight size={13} />
            </button>
          </div>
        </div>

        {/* B. Recent Incident Feed */}
        <div className="rg-card">
          <div className="rg-card-head">
            <div>
              <div className="rg-card-title">
                <LuTriangleAlert size={16} style={{ color: "var(--red)" }} />
                Recent Incident Feed
              </div>
              <div className="rg-card-sub">Live records from SQLite accidents.db</div>
            </div>
            <button
              type="button"
              className="rg-btn rg-btn-sm"
              onClick={() => onNavigate("incident-management")}
            >
              View All
              <LuArrowRight size={13} />
            </button>
          </div>

          <div className="rg-feed-list">
            {recentFeed.length === 0 ? (
              <div style={{ padding: 24, textAlign: "center", color: "var(--text-secondary)" }}>
                No incidents recorded yet.
              </div>
            ) : (
              recentFeed.map((inc) => (
                <button
                  key={inc.id}
                  type="button"
                  className={`rg-feed-item ${inc.is_accident ? "is-accident" : "is-clear"}`}
                  onClick={() => onSelectIncident(inc)}
                >
                  {inc.screenshot_url ? (
                    <img
                      src={mediaUrl(inc.screenshot_url)}
                      alt={inc.filename}
                      className="rg-feed-thumb"
                    />
                  ) : (
                    <div className="rg-feed-thumb" />
                  )}

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span className="rg-mono" style={{ fontSize: 11.5, fontWeight: 700, color: "var(--cyan)" }}>
                        {inc.incident_code}
                      </span>
                      <span style={{ fontSize: 12, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {inc.filename}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>
                      {inc.status}
                    </div>
                    <div className="rg-mono" style={{ fontSize: 10.5, color: "var(--text-secondary)", marginTop: 2 }}>
                      {inc.created_at} · {inc.confidence}%
                    </div>
                  </div>

                  <span
                    className={`rg-badge ${
                      inc.is_accident ? "red" : "green"
                    }`}
                  >
                    {inc.alert_status}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* C. Traffic Overview */}
        <div className="rg-card">
          <div className="rg-card-head">
            <div>
              <div className="rg-card-title">Traffic Overview</div>
              <div className="rg-card-sub">
                Vehicle class distribution &amp; daily analysis trend
              </div>
            </div>
            <button
              type="button"
              className="rg-btn rg-btn-sm"
              onClick={() => onNavigate("traffic-intelligence")}
            >
              Details
            </button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: 10, alignItems: "center" }}>
            <div style={{ width: 130, height: 130, position: "relative" }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={vehicleDist}
                    dataKey="count"
                    nameKey="name"
                    innerRadius={38}
                    outerRadius={56}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {vehicleDist.map((entry, idx) => (
                      <Cell key={entry.name} fill={VEHICLE_COLORS[idx % VEHICLE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "#0F1724",
                      border: "1px solid rgba(0,200,255,0.3)",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  pointerEvents: "none",
                }}
              >
                <span className="rg-mono" style={{ fontSize: 16, fontWeight: 700 }}>
                  {totalVehAppearances}
                </span>
                <span style={{ fontSize: 9.5, color: "var(--text-secondary)" }}>Labels</span>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              {vehicleDist.map((v, idx) => (
                <div
                  key={v.name}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12 }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: VEHICLE_COLORS[idx % VEHICLE_COLORS.length],
                      }}
                    />
                    {v.name}
                  </span>
                  <span className="rg-mono" style={{ color: "var(--text-secondary)" }}>
                    {v.count} ({v.percentage}%)
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ height: 112, marginTop: 10 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeline} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
                <defs>
                  <linearGradient id="ccTrendCyan" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00C8FF" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#00C8FF" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="ccTrendRed" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FF3B4F" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#FF3B4F" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: "#8492A6", fontSize: 10 }} stroke="transparent" />
                <YAxis tick={{ fill: "#8492A6", fontSize: 10 }} stroke="transparent" />
                <Tooltip
                  contentStyle={{
                    background: "#0F1724",
                    border: "1px solid rgba(0,200,255,0.3)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Area type="monotone" dataKey="total" name="Analyzed" stroke="#00C8FF" fill="url(#ccTrendCyan)" strokeWidth={2} />
                <Area type="monotone" dataKey="accidents" name="Accidents" stroke="#FF3B4F" fill="url(#ccTrendRed)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Bottom Row: System Health + Visual Spotlights */}
      <section className="rg-cc-bottom-grid">
        <div className="rg-card">
          <div className="rg-card-head">
            <div>
              <div className="rg-card-title">
                <LuShieldCheck size={16} style={{ color: "var(--green)" }} />
                System Health &amp; Connectivity
              </div>
              <div className="rg-card-sub">Live service verification from /api/system-health</div>
            </div>
            <button
              type="button"
              className="rg-btn rg-btn-sm"
              onClick={() => onNavigate("settings")}
            >
              Diagnostics
            </button>
          </div>

          <div className="rg-health-grid">
            {healthNodes.map((n) => (
              <HealthGauge key={n.label} {...n} />
            ))}
          </div>
        </div>

        <div className="rg-spotlight-grid">
          <div className="rg-spotlight-card">
            <img src={vehiclePerception} alt="AI Vehicle Perception" />
            <div className="rg-spotlight-body">
              <span className="rg-badge cyan" style={{ marginBottom: 8 }}>
                YOLOv8 Dual Pipeline
              </span>
              <h3 style={{ fontFamily: "var(--font-display)", fontSize: 17 }}>
                AI Accident Detection
              </h3>
              <p style={{ fontSize: 12.5, color: "#BAC6D8", margin: "4px 0 12px" }}>
                Upload dashcam or CCTV video to run real YOLOv8 inference &amp; PDF reporting.
              </p>
              <button
                type="button"
                className="rg-btn rg-btn-sm rg-btn-primary"
                onClick={() => onNavigate("accident-detection")}
              >
                Launch Detection Workspace
                <LuArrowRight size={13} />
              </button>
            </div>
          </div>

          <div className="rg-spotlight-card">
            <img src={smartCitySkyline} alt="Smart City Road Safety" />
            <div className="rg-spotlight-body">
              <span className="rg-badge green" style={{ marginBottom: 8 }}>
                Smarter Roads
              </span>
              <h3 style={{ fontFamily: "var(--font-display)", fontSize: 17 }}>
                Evidence &amp; Model Intelligence
              </h3>
              <p style={{ fontSize: 12.5, color: "#BAC6D8", margin: "4px 0 12px" }}>
                Browse archived frames, annotated outputs, and verified model architecture details.
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="rg-btn rg-btn-sm"
                  onClick={() => onNavigate("evidence-archive")}
                >
                  Evidence Archive
                </button>
                <button
                  type="button"
                  className="rg-btn rg-btn-sm"
                  onClick={() => onNavigate("model-information")}
                >
                  Model Specs
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}


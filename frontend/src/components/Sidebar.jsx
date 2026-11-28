import {
  LuLayoutDashboard,
  LuVideo,
  LuScanLine,
  LuActivity,
  LuTriangleAlert,
  LuTrendingUp,
  LuFolderSearch,
  LuFileText,
  LuCpu,
  LuSettings,
  LuPanelLeftClose,
  LuPanelLeftOpen,
} from "react-icons/lu";
import Logo from "./Logo";
import smartCitySkyline from "../assets/road-guard/smart-city-skyline.jpg";

const NAV_ITEMS = [
  { id: "command-center", label: "Command Center", icon: LuLayoutDashboard },
  { id: "live-surveillance", label: "Live Surveillance", icon: LuVideo },
  { id: "accident-detection", label: "Accident Detection", icon: LuScanLine, showAccidentBadge: true },
  { id: "video-analytics", label: "Video Analytics", icon: LuActivity },
  { id: "incident-management", label: "Incident Management", icon: LuTriangleAlert },
  { id: "traffic-intelligence", label: "Traffic Intelligence", icon: LuTrendingUp },
  { id: "evidence-archive", label: "Evidence Archive", icon: LuFolderSearch },
  { id: "reports-analytics", label: "Reports & Analytics", icon: LuFileText },
  { id: "model-information", label: "Model Information", icon: LuCpu },
  { id: "settings", label: "Settings", icon: LuSettings },
];

export default function Sidebar({
  activeRoute,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  systemHealth,
  accidentCount,
}) {
  const backendOnline = systemHealth?.backend?.status === "online";
  const modelReady = Boolean(systemHealth?.models?.accident_model?.loaded);
  const dbConnected = systemHealth?.database?.status === "connected";
  const twilioConfigured = Boolean(systemHealth?.twilio?.configured);

  const handleNav = (id) => {
    onNavigate(id);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <aside
      className={`rg-sidebar${collapsed ? " collapsed" : ""}${mobileOpen ? " mobile-open" : ""}`}
    >
      <div
        className="rg-sidebar-bg"
        style={{ backgroundImage: `url(${smartCitySkyline})` }}
      />

      <div className="rg-brand">
        <button
          type="button"
          className="rg-brand-link"
          onClick={() => handleNav("command-center")}
          title="AI Road Guard — Command Center"
        >
          <Logo size={36} />
          {!collapsed && (
            <div className="rg-brand-copy">
              <span className="rg-brand-title">AI ROAD GUARD</span>
              <span className="rg-brand-sub">Traffic Surveillance</span>
            </div>
          )}
        </button>

        <button
          type="button"
          className="rg-collapse-btn"
          onClick={onToggleCollapse}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <LuPanelLeftOpen size={15} /> : <LuPanelLeftClose size={15} />}
        </button>
      </div>

      <nav className="rg-nav" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`rg-nav-item${active ? " active" : ""}`}
              onClick={() => handleNav(item.id)}
              title={collapsed ? item.label : undefined}
            >
              <Icon className="rg-nav-icon" />
              {!collapsed && <span className="rg-nav-label">{item.label}</span>}
              {!collapsed && item.showAccidentBadge && accidentCount > 0 && (
                <span className="rg-nav-badge">{accidentCount}</span>
              )}
            </button>
          );
        })}
      </nav>

      {!collapsed && (
        <div className="rg-sys-panel">
          <div className="rg-sys-header">
            <span className={`rg-dot pulse ${backendOnline ? "ok" : "err"}`} />
            <span>{backendOnline ? "System Online" : "Backend Unreachable"}</span>
          </div>
          <div className="rg-sys-list">
            <div className="rg-sys-row">
              <span className="rg-sys-name">
                <span className={`rg-dot ${modelReady ? "ok" : "err"}`} />
                YOLOv8
              </span>
              <span className={`rg-sys-val ${modelReady ? "ok" : "err"}`}>
                {modelReady ? "Ready" : "Offline"}
              </span>
            </div>
            <div className="rg-sys-row">
              <span className="rg-sys-name">
                <span className={`rg-dot ${backendOnline ? "cyan" : "err"}`} />
                Backend
              </span>
              <span className={`rg-sys-val ${backendOnline ? "cyan" : "err"}`}>
                {backendOnline ? "Online" : "Offline"}
              </span>
            </div>
            <div className="rg-sys-row">
              <span className="rg-sys-name">
                <span className={`rg-dot ${dbConnected ? "ok" : "err"}`} />
                Database
              </span>
              <span className={`rg-sys-val ${dbConnected ? "ok" : "err"}`}>
                {dbConnected ? "Connected" : "Offline"}
              </span>
            </div>
            <div className="rg-sys-row">
              <span className="rg-sys-name">
                <span className={`rg-dot ${twilioConfigured ? "ok" : "warn"}`} />
                Twilio Alerts
              </span>
              <span className={`rg-sys-val ${twilioConfigured ? "ok" : "warn"}`}>
                {twilioConfigured ? "Ready" : "Not Set"}
              </span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}

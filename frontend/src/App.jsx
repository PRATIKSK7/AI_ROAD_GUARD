import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { api } from "./api/client";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import ToastStack from "./components/Toast";
import IncidentDetailModal from "./components/IncidentDetailModal";
import CommandCenter from "./pages/CommandCenter";
import LiveSurveillance from "./pages/LiveSurveillance";
import AccidentDetection from "./pages/AccidentDetection";
import VideoAnalytics from "./pages/VideoAnalytics";
import IncidentManagement from "./pages/IncidentManagement";
import TrafficIntelligence from "./pages/TrafficIntelligence";
import EvidenceArchive from "./pages/EvidenceArchive";
import ReportsAnalytics from "./pages/ReportsAnalytics";
import ModelInformation from "./pages/ModelInformation";
import SettingsPage from "./pages/SettingsPage";

export default function App() {
  const [activeRoute, setActiveRoute] = useState("command-center");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [stats, setStats] = useState(null);
  const [systemHealth, setSystemHealth] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [backendError, setBackendError] = useState("");

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [surveillanceIncident, setSurveillanceIncident] = useState(null);
  const [toasts, setToasts] = useState([]);

  const pushToast = useCallback((toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, ...toast }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadDashboardData = useCallback(async () => {
    const [s, h, a, inc] = await Promise.all([
      api.getDashboardStats(),
      api.getSystemHealth(),
      api.getAnalytics(),
      api.getIncidents({ limit: 200 }),
    ]);
    setStats(s);
    setSystemHealth(h);
    setAnalytics(a);
    setIncidents(inc.items || []);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setBackendError("");
    try {
      await loadDashboardData();
    } catch (err) {
      const msg = err.message || "Could not connect to FastAPI backend.";
      setBackendError(msg);
      pushToast({
        variant: "red",
        title: "Backend unreachable",
        message: msg,
      });
    } finally {
      setLoading(false);
    }
  }, [loadDashboardData, pushToast]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.getDashboardStats(),
      api.getSystemHealth(),
      api.getAnalytics(),
      api.getIncidents({ limit: 200 }),
    ])
      .then(([s, h, a, inc]) => {
        if (!cancelled) {
          setStats(s);
          setSystemHealth(h);
          setAnalytics(a);
          setIncidents(inc.items || []);
          setBackendError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = err.message || "Could not connect to FastAPI backend.";
          setBackendError(msg);
          pushToast({
            variant: "red",
            title: "Backend unreachable",
            message: msg,
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pushToast]);

  const handleOpenSurveillanceIncident = (incident) => {
    setSurveillanceIncident(incident);
    setActiveRoute("live-surveillance");
  };

  const renderPage = () => {
    switch (activeRoute) {
      case "command-center":
        return (
          <CommandCenter
            stats={stats}
            analytics={analytics}
            systemHealth={systemHealth}
            incidents={incidents}
            loading={loading}
            onNavigate={setActiveRoute}
            onSelectIncident={setSelectedIncident}
            onOpenSurveillanceIncident={handleOpenSurveillanceIncident}
          />
        );
      case "live-surveillance":
        return (
          <LiveSurveillance
            initialIncident={surveillanceIncident}
            onToast={pushToast}
          />
        );
      case "accident-detection":
        return (
          <AccidentDetection
            systemHealth={systemHealth}
            onToast={pushToast}
            onAnalysisComplete={() => refreshAll()}
          />
        );
      case "video-analytics":
        return <VideoAnalytics onToast={pushToast} />;
      case "incident-management":
        return (
          <IncidentManagement
            incidents={incidents}
            systemHealth={systemHealth}
            globalSearch={searchQuery}
            onSelectIncident={setSelectedIncident}
          />
        );
      case "traffic-intelligence":
        return <TrafficIntelligence analytics={analytics} loading={loading} error={backendError} />;
      case "evidence-archive":
        return (
          <EvidenceArchive
            incidents={incidents}
            globalSearch={searchQuery}
            onSelectIncident={setSelectedIncident}
          />
        );
      case "reports-analytics":
        return <ReportsAnalytics incidents={incidents} analytics={analytics} />;
      case "model-information":
        return <ModelInformation />;
      case "settings":
        return (
          <SettingsPage
            systemHealth={systemHealth}
            onRefreshAll={refreshAll}
            onToast={pushToast}
          />
        );
      default:
        return null;
    }
  };

  const accidentCount = stats?.total_accidents ?? 0;

  return (
    <div className="rg-shell">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        systemHealth={systemHealth}
        accidentCount={accidentCount}
      />

      {mobileMenuOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.55)",
            zIndex: 35,
          }}
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      <div className="rg-main-wrap">
        <Topbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSearchSubmit={() => setActiveRoute("incident-management")}
          accidentCount={accidentCount}
          onOpenIncidents={() => setActiveRoute("incident-management")}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="rg-page">
          {backendError && (
            <div
              className="rg-card"
              style={{
                marginBottom: 16,
                borderColor: "var(--red-border)",
                background: "var(--red-soft)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
              }}
              role="alert"
            >
              <div style={{ fontSize: 13 }}>
                <strong>Backend Connection Error:</strong> {backendError} (Check Settings or backend port)
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="rg-btn rg-btn-sm" onClick={refreshAll}>
                  Retry
                </button>
                <button type="button" className="rg-btn rg-btn-sm" onClick={() => setActiveRoute("settings")}>
                  Settings
                </button>
              </div>
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeRoute}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              {renderPage()}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <IncidentDetailModal
        incident={selectedIncident}
        onClose={() => setSelectedIncident(null)}
        onOpenInSurveillance={handleOpenSurveillanceIncident}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

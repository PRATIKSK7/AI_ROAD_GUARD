const DEFAULT_API_BASE =
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export function getApiBaseUrl() {
  try {
    const saved = localStorage.getItem("rg_api_base_url");
    if (saved && /^https?:\/\//i.test(saved.trim())) {
      return saved.trim().replace(/\/+$/, "");
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_API_BASE.replace(/\/+$/, "");
}

export function setApiBaseUrl(url) {
  try {
    if (!url || !url.trim()) {
      localStorage.removeItem("rg_api_base_url");
    } else {
      localStorage.setItem("rg_api_base_url", url.trim().replace(/\/+$/, ""));
    }
  } catch {
    // ignore storage errors
  }
}

export function mediaUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  const base = getApiBaseUrl();
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}

async function request(path, options = {}) {
  const url = `${getApiBaseUrl()}${path}`;
  const res = await fetch(url, options);
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      detail = body.detail || body.message || detail;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  getHome: () => request("/"),
  getDashboardStats: () => request("/dashboard-stats"),
  getSystemHealth: () => request("/api/system-health"),
  getIncidents: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") {
        qs.set(k, String(v));
      }
    });
    return request(`/api/incidents?${qs.toString()}`);
  },
  getIncidentById: (id) => request(`/api/incidents/${id}`),
  getAnalytics: () => request("/api/analytics"),
  getAvailableVideos: () => request("/api/videos"),
  getVideoAnalytics: (incidentId, conf = 0.25) =>
    request(`/api/video-analytics/${incidentId}?conf=${encodeURIComponent(conf)}`),
  getModelInfo: () => request("/api/model-info"),
  getSummaryPdfUrl: () => `${getApiBaseUrl()}/api/reports/summary-pdf`,

  uploadVideo: (file, { conf = 0.25, sendAlert = true } = {}) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("conf", String(conf));
    formData.append("send_alert", String(sendAlert));
    return request("/upload-video", {
      method: "POST",
      body: formData,
    });
  },

  detectFrame: (blob, conf = 0.25) => {
    const formData = new FormData();
    formData.append("file", blob, "frame.jpg");
    formData.append("conf", String(conf));
    return request("/api/detect-frame", {
      method: "POST",
      body: formData,
    });
  },
};


import { useEffect, useRef, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { LuActivity, LuRefreshCw, LuFilm, LuClock } from "react-icons/lu";
import { api, mediaUrl } from "../api/client";

export default function VideoAnalytics({ onToast }) {
  const [videos, setVideos] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [conf, setConf] = useState(0.25);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [activeFrameIdx, setActiveFrameIdx] = useState(0);

  const videoRef = useRef(null);

  useEffect(() => {
    api
      .getAvailableVideos()
      .then((res) => {
        const items = res.items || [];
        setVideos(items);
        setError("");
        if (items.length > 0) {
          setSelectedId(String(items[0].id));
        }
      })
      .catch((err) => {
        setError(err.message || "Failed to load videos");
        onToast?.({ variant: "red", title: "Failed to load videos", message: err.message });
      });
  }, [onToast]);

  const runVideoAnalytics = async (id, confVal) => {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const res = await api.getVideoAnalytics(id, confVal);
      setData(res);
      setActiveFrameIdx(0);
    } catch (err) {
      setError(err.message || "Video analytics error");
      onToast?.({ variant: "red", title: "Video analytics error", message: err.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    api
      .getVideoAnalytics(selectedId, conf)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setError("");
          setActiveFrameIdx(0);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message || "Video analytics error");
          onToast?.({ variant: "red", title: "Video analytics error", message: err.message });
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedId, conf, onToast]);

  const timeline = data?.timeline || [];
  const activePoint = timeline[activeFrameIdx] || timeline[0] || null;
  const meta = data?.video_metadata || {};
  const totals = data?.totals || {};

  const seekToPoint = (idx) => {
    setActiveFrameIdx(idx);
    const point = timeline[idx];
    if (point && videoRef.current) {
      videoRef.current.currentTime = point.timestamp_sec || 0;
    }
  };

  return (
    <div>
      <div className="rg-page-header">
        <div>
          <h1 className="rg-page-title">Video Analytics</h1>
          <p className="rg-page-desc">
            Sampled frame-level YOLOv8 vehicle &amp; model telemetry synchronized with stored footage playback.
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <select
            className="rg-select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Select video for analytics"
          >
            {videos.length === 0 && <option value="">No analyzed videos found</option>}
            {videos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.incident_code} — {v.filename}
              </option>
            ))}
          </select>

          <select
            className="rg-select"
            value={conf}
            onChange={(e) => setConf(Number(e.target.value))}
            aria-label="Confidence threshold"
          >
            {[0.15, 0.25, 0.4, 0.55].map((c) => (
              <option key={c} value={c}>
                Conf ≥ {Math.round(c * 100)}%
              </option>
            ))}
          </select>

          <button
            type="button"
            className="rg-btn rg-btn-primary"
            onClick={() => runVideoAnalytics(selectedId, conf)}
            disabled={loading || !selectedId}
          >
            <LuRefreshCw size={14} className={loading ? "rg-spin" : ""} />
            {loading ? "Analyzing…" : "Run Sampling"}
          </button>
        </div>
      </div>

      {error && (
        <div className="rg-card" style={{ marginBottom: 16, borderColor: "var(--red-border)", color: "#FFB3BA" }}>
          <strong>Video Analytics Error:</strong> {error}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="rg-grid-4" style={{ marginBottom: 16 }}>
        <div className="rg-card">
          <div className="rg-tel-k">Total Video Frames</div>
          <div className="rg-kpi-val" style={{ marginTop: 6 }}>
            {loading ? "—" : meta.total_frames ?? 0}
          </div>
          <div className="rg-kpi-sub">
            {meta.fps ? `${meta.fps} FPS · ${meta.duration_sec}s` : "Image / unknown FPS"}
          </div>
        </div>
        <div className="rg-card">
          <div className="rg-tel-k">Vehicle Detections (Sampled)</div>
          <div className="rg-kpi-val" style={{ marginTop: 6, color: "var(--cyan)" }}>
            {loading ? "—" : totals.total_vehicle_detections ?? 0}
          </div>
          <div className="rg-kpi-sub">
            Across {meta.sampled_frames ?? 0} sampled frames
          </div>
        </div>
        <div className="rg-card">
          <div className="rg-tel-k">best.pt Detections</div>
          <div className="rg-kpi-val" style={{ marginTop: 6, color: "var(--amber)" }}>
            {loading ? "—" : totals.accident_model_detections ?? 0}
          </div>
          <div className="rg-kpi-sub">
            Recorded DB status: {data?.incident?.status || "—"}
          </div>
        </div>
        <div className="rg-card">
          <div className="rg-tel-k">Mean / Peak Confidence</div>
          <div className="rg-kpi-val" style={{ marginTop: 6, color: "var(--green)" }}>
            {loading ? "—" : `${totals.avg_confidence ?? 0}%`}
          </div>
          <div className="rg-kpi-sub">
            Peak: {totals.max_confidence ?? 0}% · Proc: {meta.processing_duration_sec ?? 0}s
          </div>
        </div>
      </div>

      <div className="rg-grid-2" style={{ marginBottom: 16 }}>
        {/* Synchronized Video Player */}
        <div className="rg-card">
          <div className="rg-card-head">
            <div className="rg-card-title">
              <LuFilm size={16} style={{ color: "var(--cyan)" }} />
              Synchronized Footage Inspection
            </div>
            {meta.width && (
              <span className="rg-badge muted rg-mono">
                {meta.width}×{meta.height}
              </span>
            )}
          </div>

          {data?.incident?.video_url ? (
            <video
              ref={videoRef}
              controls
              src={mediaUrl(data.incident.video_url)}
              style={{
                width: "100%",
                borderRadius: 12,
                background: "#04070C",
                border: "1px solid var(--border-subtle)",
                maxHeight: 290,
              }}
            />
          ) : (
            <div style={{ padding: 40, textAlign: "center", color: "var(--text-secondary)" }}>
              Select a video to inspect.
            </div>
          )}

          {activePoint && (
            <div className="rg-card" style={{ marginTop: 12, padding: 12, background: "rgba(9,13,20,0.65)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                <span className="rg-mono" style={{ fontSize: 12, color: "var(--cyan)", fontWeight: 700 }}>
                  <LuClock size={12} style={{ marginRight: 5 }} />
                  Timestamp {activePoint.timestamp_label} (Frame #{activePoint.frame_idx})
                </span>
                <span className="rg-badge cyan rg-mono">
                  {activePoint.vehicle_count} vehicles · Avg {activePoint.avg_conf}%
                </span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {Object.entries(activePoint.vehicles_by_class || {}).map(([cls, cnt]) => (
                  <span key={cls} className="rg-badge green">
                    {cls}: {cnt}
                  </span>
                ))}
                {activePoint.model_boxes_count > 0 && (
                  <span className="rg-badge red">
                    best.pt boxes: {activePoint.model_boxes_count}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Category Distribution */}
        <div className="rg-card">
          <div className="rg-card-head">
            <div className="rg-card-title">
              <LuActivity size={16} style={{ color: "var(--cyan)" }} />
              Vehicle Category Distribution (Sampled Frames)
            </div>
          </div>

          <div style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.vehicle_distribution || []} margin={{ top: 10, right: 16, left: -14, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "#8492A6", fontSize: 12 }} stroke="transparent" />
                <YAxis tick={{ fill: "#8492A6", fontSize: 11 }} stroke="transparent" />
                <Tooltip
                  contentStyle={{
                    background: "#0F1724",
                    border: "1px solid rgba(0,200,255,0.3)",
                    borderRadius: 8,
                  }}
                />
                <Bar dataKey="count" name="Detections" fill="#00C8FF" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detection Timeline */}
      <div className="rg-card">
        <div className="rg-card-head">
          <div>
            <div className="rg-card-title">Frame-Level Detection Timeline</div>
            <div className="rg-card-sub">
              Click any timestamp pill below to seek the synchronized video player
            </div>
          </div>
        </div>

        <div style={{ height: 220, marginBottom: 14 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={timeline} margin={{ top: 8, right: 16, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="vaVehicles" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#00C8FF" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#00C8FF" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="vaModel" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FF3B4F" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#FF3B4F" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
              <XAxis dataKey="timestamp_label" tick={{ fill: "#8492A6", fontSize: 11 }} stroke="transparent" />
              <YAxis tick={{ fill: "#8492A6", fontSize: 11 }} stroke="transparent" />
              <Tooltip
                contentStyle={{
                  background: "#0F1724",
                  border: "1px solid rgba(0,200,255,0.3)",
                  borderRadius: 8,
                }}
              />
              <Area type="monotone" dataKey="vehicle_count" name="Vehicles" stroke="#00C8FF" fill="url(#vaVehicles)" strokeWidth={2} />
              <Area type="monotone" dataKey="model_boxes_count" name="best.pt Boxes" stroke="#FF3B4F" fill="url(#vaModel)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {timeline.map((pt, idx) => (
            <button
              key={pt.frame_idx}
              type="button"
              className={`rg-btn rg-btn-sm ${idx === activeFrameIdx ? "rg-btn-primary" : ""}`}
              onClick={() => seekToPoint(idx)}
            >
              <span className="rg-mono">{pt.timestamp_label}</span>
              <span style={{ opacity: 0.8 }}>({pt.vehicle_count})</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

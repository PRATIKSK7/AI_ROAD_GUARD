import { useEffect, useRef, useState, useCallback } from "react";
import {
  LuPlay,
  LuPause,
  LuMaximize2,
  LuScanLine,
  LuEye,
  LuEyeOff,
  LuUpload,
  LuCamera,
  LuCameraOff,
  LuActivity,
} from "react-icons/lu";
import { api, mediaUrl } from "../api/client";

const CATEGORY_COLORS = {
  Car: "#00C8FF",
  Truck: "#FFB020",
  Bus: "#7C6BFF",
  Motorcycle: "#20D6A1",
  Bicycle: "#38BDF8",
  Model: "#FF3B4F",
};

export default function LiveSurveillance({ initialIncident, onToast }) {
  const [videos, setVideos] = useState([]);
  const [videosLoading, setVideosLoading] = useState(true);
  const [videosError, setVideosError] = useState("");
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [sourceMode, setSourceMode] = useState("original"); // original | annotated | local | webcam
  const [localUrl, setLocalUrl] = useState(null);
  const [localName, setLocalName] = useState("");
  const [webcamActive, setWebcamActive] = useState(false);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);

  const [showOverlay, setShowOverlay] = useState(true);
  const [autoDetect, setAutoDetect] = useState(true);
  const [confThreshold, setConfThreshold] = useState(0.25);
  const [scanning, setScanning] = useState(false);
  const [frameDetections, setFrameDetections] = useState(null);

  const stageRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const streamRef = useRef(null);
  const scanningRef = useRef(false);

  useEffect(() => {
    api
      .getAvailableVideos()
      .then((res) => {
        const items = res.items || [];
        setVideos(items);
        setVideosError("");
        if (initialIncident?.video_available) {
          setSelectedVideo(initialIncident);
        } else if (items.length > 0) {
          setSelectedVideo(items[0]);
        }
      })
      .catch((err) => {
        setVideosError(err.message || "Failed to load videos");
        onToast?.({ variant: "red", title: "Failed to load video list", message: err.message });
      })
      .finally(() => {
        setVideosLoading(false);
      });
  }, [initialIncident, onToast]);

  useEffect(() => {
    return () => {
      if (localUrl) URL.revokeObjectURL(localUrl);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [localUrl]);

  const drawOverlay = useCallback(
    (detResult) => {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      if (!canvas || !video) return;
      const rect = video.getBoundingClientRect();
      canvas.width = rect.width || 960;
      canvas.height = rect.height || 540;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (!showOverlay || !detResult) return;

      const vw = video.videoWidth || detResult.width || 1280;
      const vh = video.videoHeight || detResult.height || 720;
      const scale = Math.min(canvas.width / vw, canvas.height / vh);
      const drawW = vw * scale;
      const drawH = vh * scale;
      const offsetX = (canvas.width - drawW) / 2;
      const offsetY = (canvas.height - drawH) / 2;

      const drawBoxList = (boxes, isCustom) => {
        for (const box of boxes || []) {
          if (!box.norm_bbox) continue;
          const [nx1, ny1, nx2, ny2] = box.norm_bbox;
          const x = offsetX + nx1 * drawW;
          const y = offsetY + ny1 * drawH;
          const w = (nx2 - nx1) * drawW;
          const h = (ny2 - ny1) * drawH;
          const color = isCustom
            ? CATEGORY_COLORS.Model
            : CATEGORY_COLORS[box.label] || "#00C8FF";

          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, w, h);

          // Corner brackets
          const c = Math.min(14, w / 4, h / 4);
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x, y + c); ctx.lineTo(x, y); ctx.lineTo(x + c, y);
          ctx.moveTo(x + w - c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + c);
          ctx.moveTo(x, y + h - c); ctx.lineTo(x, y + h); ctx.lineTo(x + c, y + h);
          ctx.moveTo(x + w - c, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - c);
          ctx.stroke();

          const tag = `${box.id ? box.id.toUpperCase() + " · " : ""}${box.label} ${box.confidence}%`;
          ctx.font = "600 11px JetBrains Mono, monospace";
          const tw = ctx.measureText(tag).width + 10;
          const ty = Math.max(0, y - 20);
          ctx.fillStyle = color;
          ctx.fillRect(x, ty, tw, 19);
          ctx.fillStyle = isCustom ? "#FFFFFF" : "#04121F";
          ctx.fillText(tag, x + 5, ty + 13);
        }
      };

      drawBoxList(detResult.vehicle_detections, false);
      drawBoxList(detResult.model_detections, true);
    },
    [showOverlay]
  );

  useEffect(() => {
    drawOverlay(frameDetections);
  }, [frameDetections, showOverlay, drawOverlay]);

  const scanCurrentFrame = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || scanningRef.current) return;
    scanningRef.current = true;
    setScanning(true);
    try {
      const offscreen = document.createElement("canvas");
      offscreen.width = video.videoWidth || 640;
      offscreen.height = video.videoHeight || 360;
      const ctx = offscreen.getContext("2d");
      ctx.drawImage(video, 0, 0, offscreen.width, offscreen.height);

      const blob = await new Promise((resolve) =>
        offscreen.toBlob(resolve, "image/jpeg", 0.85)
      );
      if (blob) {
        const res = await api.detectFrame(blob, confThreshold);
        setFrameDetections(res);
      }
    } catch {
      // ignore transient frame capture error
    } finally {
      scanningRef.current = false;
      setScanning(false);
    }
  }, [confThreshold]);

  useEffect(() => {
    if (!autoDetect || !playing) return;
    const timer = setInterval(() => {
      scanCurrentFrame();
    }, 1100);
    return () => clearInterval(timer);
  }, [autoDetect, playing, scanCurrentFrame]);

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setWebcamActive(false);
  };

  const toggleWebcam = async () => {
    if (webcamActive) {
      stopWebcam();
      setSourceMode("original");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      streamRef.current = stream;
      setSourceMode("webcam");
      setWebcamActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setPlaying(true);
      }
    } catch (err) {
      onToast?.({
        variant: "red",
        title: "Camera access unavailable",
        message: err.message || "Browser denied or has no camera attached.",
      });
    }
  };

  const handleLocalUpload = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    stopWebcam();
    if (localUrl) URL.revokeObjectURL(localUrl);
    const objUrl = URL.createObjectURL(f);
    setLocalUrl(objUrl);
    setLocalName(f.name);
    setSourceMode("local");
    setFrameDetections(null);
  };

  const togglePlay = async () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      await video.play();
      setPlaying(true);
    } else {
      video.pause();
      setPlaying(false);
    }
  };

  const handleSeek = (e) => {
    const val = Number(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = val;
      setCurrentTime(val);
    }
  };

  const handleRateChange = (rate) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  };

  const toggleFullscreen = () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      stageRef.current.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  };

  const activeSrc =
    sourceMode === "webcam"
      ? undefined
      : sourceMode === "local"
      ? localUrl
      : sourceMode === "annotated" && selectedVideo?.annotated_video_url
      ? mediaUrl(selectedVideo.annotated_video_url)
      : mediaUrl(selectedVideo?.video_url);

  const fmtTime = (sec) => {
    const s = Math.floor(sec || 0);
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  };

  return (
    <div>
      <div className="rg-page-header">
        <div>
          <h1 className="rg-page-title">Live Surveillance Workspace</h1>
          <p className="rg-page-desc">
            Inspect stored surveillance clips, local uploads, or authorized browser camera feeds with real-time YOLOv8 frame overlay.
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleLocalUpload}
            style={{ display: "none" }}
          />
          <button type="button" className="rg-btn" onClick={() => fileInputRef.current?.click()}>
            <LuUpload size={15} />
            Load Local Video
          </button>
          <button
            type="button"
            className={`rg-btn ${webcamActive ? "rg-btn-danger" : ""}`}
            onClick={toggleWebcam}
          >
            {webcamActive ? <LuCameraOff size={15} /> : <LuCamera size={15} />}
            {webcamActive ? "Stop Camera" : "Browser Camera"}
          </button>
        </div>
      </div>

      <div className="rg-surv-layout">
        {/* Main Video Stage */}
        <div className="rg-card" style={{ padding: 14 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              marginBottom: 12,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span className="rg-badge cyan rg-mono">
                <span className="rg-dot cyan pulse" />
                {sourceMode === "webcam"
                  ? "BROWSER CAMERA"
                  : sourceMode === "local"
                  ? `LOCAL · ${localName}`
                  : selectedVideo
                  ? `${selectedVideo.incident_code} · ${selectedVideo.filename}`
                  : "NO SOURCE"}
              </span>
              {scanning && (
                <span className="rg-badge amber">
                  <LuActivity size={12} className="rg-spin" />
                  YOLOv8 scanning frame
                </span>
              )}
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <select
                className="rg-select"
                value={selectedVideo?.id || ""}
                disabled={videosLoading || videos.length === 0}
                onChange={(e) => {
                  stopWebcam();
                  const found = videos.find((v) => String(v.id) === e.target.value);
                  if (found) {
                    setSelectedVideo(found);
                    setSourceMode("original");
                    setFrameDetections(null);
                  }
                }}
                aria-label="Select recorded footage"
              >
                {videosLoading && <option value="">Loading stored videos…</option>}
                {!videosLoading && videos.length === 0 && (
                  <option value="">No stored videos available</option>
                )}
                {videos.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.incident_code} — {v.filename} ({v.is_accident ? "Accident" : "Clear"})
                  </option>
                ))}
              </select>

              {selectedVideo?.annotated_video_url && sourceMode !== "local" && !webcamActive && (
                <button
                  type="button"
                  className={`rg-btn rg-btn-sm ${sourceMode === "annotated" ? "rg-btn-primary" : ""}`}
                  onClick={() =>
                    setSourceMode((m) => (m === "annotated" ? "original" : "annotated"))
                  }
                >
                  {sourceMode === "annotated" ? "Annotated Output" : "Raw Source"}
                </button>
              )}
            </div>
          </div>

          <div ref={stageRef} className="rg-video-stage">
            {!activeSrc && !webcamActive && (
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "var(--text-secondary)",
                  textAlign: "center",
                  padding: 24,
                  zIndex: 1,
                }}
              >
                <div style={{ fontWeight: 700, color: "var(--text-primary)", marginBottom: 6 }}>
                  {videosError
                    ? "Unable to load surveillance footage"
                    : videosLoading
                    ? "Loading stored footage…"
                    : "No stored footage selected"}
                </div>
                <div style={{ fontSize: 12.5 }}>
                  {videosError || "Select a stored video, load a local video file, or enable browser camera."}
                </div>
              </div>
            )}
            <video
              ref={videoRef}
              src={activeSrc}
              crossOrigin="anonymous"
              className="rg-video-el"
              onLoadedData={() => {
                if (videoRef.current) {
                  setDuration(videoRef.current.duration || 0);
                  scanCurrentFrame();
                }
              }}
              onTimeUpdate={() => {
                if (videoRef.current) {
                  setCurrentTime(videoRef.current.currentTime || 0);
                }
              }}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
            />
            <canvas ref={canvasRef} className="rg-canvas-overlay" />

            {/* CCTV HUD Corners */}
            <div className="rg-hud-overlay">
              <div className="rg-hud-tag" style={{ top: 12, left: 12 }}>
                <span className={`rg-dot ${playing ? "ok pulse" : "amber"}`} />
                {playing ? "PLAYBACK ACTIVE" : "PAUSED"} · {fmtTime(currentTime)} / {fmtTime(duration)}
              </div>
              {frameDetections && (
                <div className="rg-hud-tag" style={{ top: 12, right: 12 }}>
                  INFERENCE: {frameDetections.inference_ms} ms · CONF ≥ {Math.round(confThreshold * 100)}%
                </div>
              )}
            </div>
          </div>

          {/* Playback Controls Bar */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              marginTop: 12,
              flexWrap: "wrap",
            }}
          >
            <button type="button" className="rg-btn rg-btn-sm rg-btn-primary" onClick={togglePlay}>
              {playing ? <LuPause size={14} /> : <LuPlay size={14} />}
              {playing ? "Pause" : "Play"}
            </button>

            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              disabled={webcamActive}
              style={{ flex: 1, accentColor: "#00C8FF", minWidth: 140 }}
              aria-label="Video timeline"
            />

            <span className="rg-mono" style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              {fmtTime(currentTime)} / {fmtTime(duration)}
            </span>

            {[0.5, 1, 1.5].map((r) => (
              <button
                key={r}
                type="button"
                className={`rg-btn rg-btn-sm ${playbackRate === r ? "rg-btn-primary" : ""}`}
                onClick={() => handleRateChange(r)}
              >
                {r}x
              </button>
            ))}

            <button
              type="button"
              className="rg-btn rg-btn-sm"
              onClick={() => setShowOverlay((v) => !v)}
            >
              {showOverlay ? <LuEye size={14} /> : <LuEyeOff size={14} />}
              Overlay
            </button>

            <button
              type="button"
              className="rg-btn rg-btn-sm"
              onClick={scanCurrentFrame}
              disabled={scanning}
            >
              <LuScanLine size={14} />
              Scan Frame
            </button>

            <button
              type="button"
              className="rg-btn rg-btn-sm"
              onClick={toggleFullscreen}
              aria-label="Fullscreen"
            >
              <LuMaximize2 size={14} />
            </button>
          </div>
        </div>

        {/* Right Telemetry Inspector */}
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="rg-card">
            <div className="rg-card-head">
              <div className="rg-card-title">Detection Controls</div>
              <span className={`rg-badge ${autoDetect ? "cyan" : "muted"}`}>
                {autoDetect ? "Auto-Scan" : "Manual"}
              </span>
            </div>

            <label style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 13, marginBottom: 12, cursor: "pointer" }}>
              <span>Auto-detect while playing</span>
              <input
                type="checkbox"
                checked={autoDetect}
                onChange={(e) => setAutoDetect(e.target.checked)}
                style={{ accentColor: "#00C8FF", width: 16, height: 16 }}
              />
            </label>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, marginBottom: 6 }}>
                <span style={{ color: "var(--text-secondary)" }}>Confidence Threshold</span>
                <span className="rg-mono" style={{ color: "var(--cyan)", fontWeight: 700 }}>
                  {Math.round(confThreshold * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={confThreshold}
                onChange={(e) => setConfThreshold(Number(e.target.value))}
                style={{ width: "100%", accentColor: "#00C8FF" }}
              />
            </div>
          </div>

          <div className="rg-card" style={{ flex: 1 }}>
            <div className="rg-card-head">
              <div className="rg-card-title">Active Frame Detections</div>
              <span className="rg-badge cyan rg-mono">
                {(frameDetections?.vehicle_detections?.length || 0) +
                  (frameDetections?.model_detections?.length || 0)}
              </span>
            </div>

            {!frameDetections ? (
              <div style={{ fontSize: 12.5, color: "var(--text-secondary)", padding: "12px 0" }}>
                Click <strong>Scan Frame</strong> or press Play to run real YOLOv8 inference on the active frame.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {Object.entries(frameDetections.vehicle_counts || {}).map(([cls, cnt]) => (
                    <span key={cls} className="rg-badge cyan">
                      {cls}: {cnt}
                    </span>
                  ))}
                  {Object.keys(frameDetections.vehicle_counts || {}).length === 0 && (
                    <span className="rg-badge muted">No COCO vehicles in frame</span>
                  )}
                </div>

                <div style={{ maxHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 7 }}>
                  {(frameDetections.vehicle_detections || []).map((d) => (
                    <div
                      key={d.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "7px 10px",
                        borderRadius: 8,
                        background: "rgba(17,25,37,0.8)",
                        border: "1px solid var(--border-subtle)",
                        fontSize: 12,
                      }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: "50%",
                            background: CATEGORY_COLORS[d.label] || "#00C8FF",
                          }}
                        />
                        <span className="rg-mono" style={{ color: "var(--text-secondary)" }}>
                          {d.id}
                        </span>
                        <strong>{d.label}</strong>
                      </span>
                      <span className="rg-mono" style={{ color: "var(--cyan)" }}>
                        {d.confidence}%
                      </span>
                    </div>
                  ))}

                  {(frameDetections.model_detections || []).map((d) => (
                    <div
                      key={d.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "7px 10px",
                        borderRadius: 8,
                        background: "rgba(255,59,79,0.08)",
                        border: "1px solid var(--red-border)",
                        fontSize: 12,
                      }}
                    >
                      <span>
                        <strong>best.pt · {d.label}</strong>
                      </span>
                      <span className="rg-mono" style={{ color: "#FF8E99" }}>
                        {d.confidence}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

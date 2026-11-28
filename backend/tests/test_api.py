import os
import sys
import shutil
import sqlite3
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.chdir(BACKEND_DIR)
import main  # noqa: E402
import database  # noqa: E402

client = TestClient(main.app)


def test_root_endpoint():
    res = client.get("/")
    assert res.status_code == 200
    body = res.json()
    assert body["Product"] == "AI Road Guard"
    assert body["Status"] == "Running Successfully"


def test_dashboard_stats():
    res = client.get("/dashboard-stats")
    assert res.status_code == 200
    body = res.json()
    for key in (
        "total_accidents",
        "total_videos_analyzed",
        "latest_confidence",
        "avg_confidence",
        "total_alerts",
        "failed_alerts",
        "vehicles_detected_count",
        "latest_alert_status",
    ):
        assert key in body
    assert body["total_videos_analyzed"] >= body["total_accidents"] >= 0


def test_system_health_no_secrets_leaked():
    res = client.get("/api/system-health")
    assert res.status_code == 200
    body = res.json()
    assert body["backend"]["status"] == "online"
    assert body["database"]["status"] == "connected"
    assert body["models"]["accident_model"]["loaded"] is True
    assert body["models"]["vehicle_model"]["loaded"] is True
    serialized = str(body)
    assert "TWILIO_AUTH_TOKEN" not in serialized
    assert "CLOUDINARY_API_SECRET" not in serialized


def test_incidents_list_and_404():
    res = client.get("/api/incidents", params={"limit": 5, "status": "accident"})
    assert res.status_code == 200
    body = res.json()
    assert "total" in body and "items" in body
    assert len(body["items"]) <= 5
    for item in body["items"]:
        assert item["is_accident"] is True

    not_found = client.get("/api/incidents/9999999")
    assert not_found.status_code == 404


def test_analytics_and_model_info():
    an = client.get("/api/analytics")
    assert an.status_code == 200
    an_body = an.json()
    assert "summary" in an_body
    assert "vehicle_distribution" in an_body
    assert "daily_timeline" in an_body

    mi = client.get("/api/model-info")
    assert mi.status_code == 200
    mi_body = mi.json()
    assert mi_body["accident_model"]["weights_exists"] is True
    assert mi_body["vehicle_model"]["weights_exists"] is True
    assert "documented_benchmarks" in mi_body


def test_videos_and_video_analytics():
    vids = client.get("/api/videos")
    assert vids.status_code == 200
    items = vids.json()["items"]
    assert len(items) > 0
    target_id = items[0]["id"]

    va = client.get(f"/api/video-analytics/{target_id}", params={"conf": 0.25})
    assert va.status_code == 200
    va_body = va.json()
    assert len(va_body["timeline"]) >= 1
    assert va_body["video_metadata"]["sampled_frames"] >= 1

    va_404 = client.get("/api/video-analytics/9999999")
    assert va_404.status_code == 404


def test_detect_frame_valid_and_invalid():
    sample_img = BACKEND_DIR / "screenshots" / "car_accident_1.mp4.jpg"
    assert sample_img.exists()
    with open(sample_img, "rb") as f:
        res = client.post(
            "/api/detect-frame",
            files={"file": ("frame.jpg", f, "image/jpeg")},
            data={"conf": "0.25"},
        )
    assert res.status_code == 200
    body = res.json()
    assert body["width"] > 0 and body["height"] > 0
    assert len(body["vehicle_detections"]) >= 1

    bad = client.post(
        "/api/detect-frame",
        files={"file": ("bad.jpg", b"not-an-image", "image/jpeg")},
    )
    assert bad.status_code == 400


def test_summary_pdf_download():
    res = client.get("/api/reports/summary-pdf")
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("application/pdf")
    assert res.content.startswith(b"%PDF")


def test_upload_video_image_pipeline_without_twilio(monkeypatch, tmp_path):
    twilio_called = {"count": 0}

    def fake_twilio(*args, **kwargs):
        twilio_called["count"] += 1
        return {"status": "skipped", "sid": None, "error": None}

    monkeypatch.setattr(main, "send_whatsapp_alert", fake_twilio)

    temp_db = tmp_path / "accidents_test.db"
    shutil.copy2(BACKEND_DIR / "accidents.db", temp_db)
    temp_conn = sqlite3.connect(str(temp_db), check_same_thread=False)
    monkeypatch.setattr(main, "conn", temp_conn)

    sample = BACKEND_DIR / "test_frame.jpg"
    assert sample.exists()
    test_filename = "pytest_tmp_frame.jpg"
    try:
        with open(sample, "rb") as f:
            res = client.post(
                "/upload-video",
                files={"file": (test_filename, f, "image/jpeg")},
                data={"conf": "0.25", "send_alert": "false"},
            )
        assert res.status_code == 200
        body = res.json()
        assert body["filename"] == test_filename
        assert body["alert"]["status"] == "not_triggered"
        assert twilio_called["count"] == 0
        assert Path(BACKEND_DIR / body["pdf_report"]).exists()
        assert Path(BACKEND_DIR / body["screenshot"]).exists()
    finally:
        temp_conn.close()
        for p in (
            BACKEND_DIR / "uploads" / test_filename,
            BACKEND_DIR / "screenshots" / f"{test_filename}.jpg",
            BACKEND_DIR / "reports" / f"{test_filename}_report.pdf",
        ):
            if p.exists():
                p.unlink()
        for run_img in (BACKEND_DIR / "runs" / "detect").glob(f"predict*/{test_filename}*"):
            run_dir = run_img.parent
            shutil.rmtree(run_dir, ignore_errors=True)

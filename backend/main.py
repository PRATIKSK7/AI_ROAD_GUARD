from database import conn, cursor
from twilio.rest import Client
from twilio.base.exceptions import TwilioRestException
import cloudinary
import cloudinary.uploader

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from ultralytics import YOLO
import numpy as np
import glob
import shutil
import os
import cv2
import time
import torch
import threading

from reportlab.platypus import (
    SimpleDocTemplate,
    Paragraph,
    Spacer,
    Image,
    Table,
    TableStyle,
)
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet
from datetime import datetime
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="AI Road Guard API", version="2.0.0")

default_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5175",
    "http://127.0.0.1:5175",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
env_origins = [
    o.strip()
    for o in os.getenv("CORS_ORIGINS", "").split(",")
    if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(default_origins + env_origins)),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for static_dir in ("screenshots", "reports", "uploads", "runs"):
    os.makedirs(static_dir, exist_ok=True)

app.mount("/media/screenshots", StaticFiles(directory="screenshots"), name="screenshots")
app.mount("/media/reports", StaticFiles(directory="reports"), name="reports")
app.mount("/media/uploads", StaticFiles(directory="uploads"), name="uploads")
app.mount("/media/runs", StaticFiles(directory="runs"), name="runs")

TWILIO_ACCOUNT_SID = os.getenv("TWILIO_ACCOUNT_SID")
TWILIO_AUTH_TOKEN = os.getenv("TWILIO_AUTH_TOKEN")
TWILIO_WHATSAPP_FROM = os.getenv("TWILIO_WHATSAPP_FROM")
TWILIO_WHATSAPP_TO = os.getenv("TWILIO_WHATSAPP_TO")
TWILIO_CONTENT_SID = os.getenv("TWILIO_CONTENT_SID")

cloudinary.config(
    cloud_name=os.getenv("CLOUDINARY_CLOUD_NAME"),
    api_key=os.getenv("CLOUDINARY_API_KEY"),
    api_secret=os.getenv("CLOUDINARY_API_SECRET")
)

# Load accident classification model (custom trained)
model_path = os.getenv("MODEL_PATH", "weights/best.pt")
model = YOLO(model_path)

# Load standard YOLOv8 object-detection model for vehicle identification.
# yolov8n.pt is downloaded automatically by Ultralytics on first run.
detection_model = YOLO("yolov8n.pt")

# COCO class IDs that represent vehicles
VEHICLE_CLASS_IDS = {1, 2, 3, 5, 7}   # bicycle, car, motorcycle, bus, truck
VEHICLE_NAMES = {
    1: "Bicycle",
    2: "Car",
    3: "Motorcycle",
    5: "Bus",
    7: "Truck",
}



def save_accident_frame(video_path, filename):

    os.makedirs("screenshots", exist_ok=True)

    cap = cv2.VideoCapture(video_path)

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))

    middle_frame = total_frames // 2

    cap.set(cv2.CAP_PROP_POS_FRAMES, middle_frame)

    success, frame = cap.read()

    if success:

        image_path = f"screenshots/{filename}.jpg"

        cv2.imwrite(image_path, frame)

        cap.release()

        return image_path

    cap.release()

    return None


def detect_vehicles(image_path: str) -> list[str]:
    """Run YOLOv8 object detection on *image_path* and return a deduplicated,
    sorted list of vehicle type names found in the frame (e.g. ['Car', 'Truck']).
    Falls back to an empty list if detection fails or no vehicles are present.
    """
    if not image_path or not os.path.exists(image_path):
        return []

    try:
        with inference_lock:
            det_results = detection_model.predict(
                source=image_path,
                conf=0.25,      # confidence threshold
                verbose=False
            )

        found: set[str] = set()

        for det in det_results:
            if det.boxes is None:
                continue
            for cls_id in det.boxes.cls.tolist():
                cls_int = int(cls_id)
                if cls_int in VEHICLE_CLASS_IDS:
                    found.add(VEHICLE_NAMES[cls_int])

        vehicles = sorted(found)
        print(f"Vehicles detected: {vehicles}")
        return vehicles

    except Exception as exc:
        print(f"Vehicle detection error: {exc}")
        return []


def generate_pdf_report(
    filename,
    status,
    confidence,
    vehicles,
    image_path
):

    os.makedirs("reports", exist_ok=True)

    pdf_path = f"reports/{filename}_report.pdf"

    doc = SimpleDocTemplate(pdf_path)

    styles = getSampleStyleSheet()

    content = []

    content.append(
        Paragraph(
            "AI ACCIDENT DETECTION REPORT",
            styles["Title"]
        )
    )

    content.append(Spacer(1, 12))

    content.append(
        Paragraph(
            f"Generated On: {datetime.now()}",
            styles["Normal"]
        )
    )

    content.append(
        Paragraph(
            f"Video File: {filename}",
            styles["Normal"]
        )
    )

    content.append(
        Paragraph(
            f"Accident Status: {status}",
            styles["Normal"]
        )
    )

    content.append(
        Paragraph(
            f"Confidence Score: {confidence:.2f}%",
            styles["Normal"]
        )
    )

    content.append(
        Paragraph(
            f"Vehicles Detected: {', '.join(vehicles)}",
            styles["Normal"]
        )
    )

    content.append(Spacer(1, 20))

    if image_path and os.path.exists(image_path):
        content.append(
            Image(
                image_path,
                width=300,
                height=180
            )
        )

    content.append(Spacer(1, 20))

    content.append(
        Paragraph(
            "Emergency Alert: Immediate verification recommended.",
            styles["Normal"]
        )
    )

    doc.build(content)

    return pdf_path
def upload_to_cloudinary(image_path):

    result = cloudinary.uploader.upload(image_path)

    return result["secure_url"]


def send_whatsapp_alert(image_url, confidence, vehicles):

    if not TWILIO_ACCOUNT_SID or not TWILIO_AUTH_TOKEN:
        return {
            "status": "skipped",
            "sid": None,
            "error": "Twilio credentials are not configured."
        }

    client = Client(
        TWILIO_ACCOUNT_SID,
        TWILIO_AUTH_TOKEN
    )

    try:
        message_payload = {
            "from_": TWILIO_WHATSAPP_FROM,
            "to": TWILIO_WHATSAPP_TO,
            "media_url": [image_url]
        }

        if TWILIO_CONTENT_SID:
            message_payload["content_sid"] = TWILIO_CONTENT_SID
            message_payload["content_variables"] = "{}"
        else:
            message_payload["body"] = (
                "ACCIDENT DETECTED\n\n"
                f"Confidence: {confidence:.2f}%\n\n"
                f"Vehicles: {', '.join(vehicles) if vehicles else 'Unknown'}"
            )

        message = client.messages.create(**message_payload)
        latest_message = message

        for _ in range(4):
            time.sleep(2)
            latest_message = client.messages(message.sid).fetch()
            if latest_message.status not in {"queued", "accepted", "sending", "sent"}:
                break

        error_parts = [
            str(latest_message.error_code)
            if latest_message.error_code
            else None,
            latest_message.error_message
        ]
        error_text = " | ".join(part for part in error_parts if part)

        if latest_message.error_code == 63016:
            error_text = (
                "63016: WhatsApp rejected this free-form message because it "
                "was outside the 24-hour customer service window. Use an "
                "approved template via TWILIO_CONTENT_SID, or send after the "
                "user messages your WhatsApp number."
            )

        print("WhatsApp Status:", latest_message.sid, latest_message.status)

        return {
            "status": latest_message.status,
            "sid": latest_message.sid,
            "error": error_text or None
        }
    except TwilioRestException as exc:
        error_text = exc.msg or str(exc)

        if exc.code == 63016:
            error_text = (
                "63016: WhatsApp rejected this free-form message because it "
                "was outside the 24-hour customer service window. Use an "
                "approved template via TWILIO_CONTENT_SID, or send after the "
                "user messages your WhatsApp number."
            )

        return {
            "status": "failed",
            "sid": None,
            "error": error_text
        }
    except Exception as exc:
        return {
            "status": "failed",
            "sid": None,
            "error": str(exc)
        }



VIDEO_ANALYTICS_CACHE: dict[tuple[int, float], dict] = {}
ALLOWED_ALERT_SENT_STATUSES = ("queued", "accepted", "sending", "sent", "delivered", "read")
db_lock = threading.RLock()
inference_lock = threading.Lock()


def _db_fetchall(sql: str, params: tuple | list = ()) -> list[tuple]:
    with db_lock:
        cur = conn.cursor()
        try:
            return cur.execute(sql, params).fetchall()
        finally:
            cur.close()


def _db_fetchone(sql: str, params: tuple | list = ()):
    with db_lock:
        cur = conn.cursor()
        try:
            return cur.execute(sql, params).fetchone()
        finally:
            cur.close()


def _db_insert(sql: str, params: tuple | list = ()) -> int | None:
    with db_lock:
        cur = conn.cursor()
        try:
            cur.execute(sql, params)
            conn.commit()
            return cur.lastrowid
        finally:
            cur.close()


def _media_url(prefix: str, path: str | None) -> str | None:
    if not path:
        return None
    normalized = path.replace("\\", "/").lstrip("/")
    if normalized.startswith(f"{prefix}/"):
        return f"/media/{normalized}"
    return f"/media/{prefix}/{os.path.basename(normalized)}"


def _find_annotated_run_file(filename: str) -> str | None:
    if not filename:
        return None
    base = os.path.basename(filename)
    stem, _ = os.path.splitext(base)
    candidates: list[str] = []
    for folder in ("runs/detect", "runs/classify"):
        if not os.path.exists(folder):
            continue
        for match in glob.glob(os.path.join(folder, "**", f"{stem}*"), recursive=True):
            if os.path.isfile(match):
                candidates.append(match)
    if not candidates:
        return None
    latest = max(candidates, key=os.path.getmtime)
    rel = os.path.relpath(latest, "runs").replace("\\", "/")
    return f"/media/runs/{rel}"


def _extract_video_metadata(video_path: str) -> dict:
    if not video_path or not os.path.exists(video_path):
        return {}
    ext = os.path.splitext(video_path)[1].lower()
    if ext in {".jpg", ".jpeg", ".png", ".bmp", ".webp"}:
        img = cv2.imread(video_path)
        if img is None:
            return {}
        h, w = img.shape[:2]
        return {"fps": 0.0, "total_frames": 1, "duration_sec": 0.0, "width": w, "height": h, "is_image": True}
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        cap.release()
        return {}
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
    cap.release()
    duration_sec = round(total_frames / fps, 2) if fps > 0 and total_frames > 0 else 0.0
    return {
        "fps": round(fps, 2),
        "total_frames": total_frames,
        "duration_sec": duration_sec,
        "width": width,
        "height": height,
        "is_image": False,
    }


def _run_frame_inference(img: np.ndarray, conf: float = 0.25) -> dict:
    t0 = time.perf_counter()
    h, w = img.shape[:2]
    vehicle_detections = []
    vehicle_counts: dict[str, int] = {}

    with inference_lock:
        det_results = detection_model.predict(source=img, conf=conf, verbose=False)
    for det in det_results:
        if det.boxes is None:
            continue
        for idx in range(len(det.boxes)):
            cls_id = int(det.boxes.cls[idx].item())
            if cls_id not in VEHICLE_CLASS_IDS:
                continue
            label = VEHICLE_NAMES[cls_id]
            score = round(float(det.boxes.conf[idx].item()) * 100, 1)
            x1, y1, x2, y2 = [float(v) for v in det.boxes.xyxy[idx].tolist()]
            vehicle_counts[label] = vehicle_counts.get(label, 0) + 1
            vehicle_detections.append({
                "id": f"veh-{idx + 1}",
                "label": label,
                "class_id": cls_id,
                "confidence": score,
                "bbox": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                "norm_bbox": [
                    round(x1 / w, 4) if w else 0,
                    round(y1 / h, 4) if h else 0,
                    round(x2 / w, 4) if w else 0,
                    round(y2 / h, 4) if h else 0,
                ],
            })

    model_detections = []
    with inference_lock:
        custom_results = model.predict(source=img, conf=conf, verbose=False)
    for res in custom_results:
        if res.boxes is not None:
            for idx in range(len(res.boxes)):
                cls_id = int(res.boxes.cls[idx].item())
                label = model.names.get(cls_id, f"Class_{cls_id}") if isinstance(model.names, dict) else str(cls_id)
                score = round(float(res.boxes.conf[idx].item()) * 100, 1)
                x1, y1, x2, y2 = [float(v) for v in res.boxes.xyxy[idx].tolist()]
                model_detections.append({
                    "id": f"mod-{idx + 1}",
                    "label": label,
                    "class_id": cls_id,
                    "confidence": score,
                    "bbox": [round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1)],
                    "norm_bbox": [
                        round(x1 / w, 4) if w else 0,
                        round(y1 / h, 4) if h else 0,
                        round(x2 / w, 4) if w else 0,
                        round(y2 / h, 4) if h else 0,
                    ],
                })
        elif res.probs is not None:
            cls_id = int(res.probs.top1)
            label = model.names.get(cls_id, str(cls_id)) if isinstance(model.names, dict) else str(cls_id)
            score = round(float(res.probs.top1conf) * 100, 1)
            model_detections.append({
                "id": "mod-cls-1",
                "label": label,
                "class_id": cls_id,
                "confidence": score,
                "bbox": None,
                "norm_bbox": None,
            })

    inference_ms = round((time.perf_counter() - t0) * 1000, 1)
    return {
        "width": w,
        "height": h,
        "inference_ms": inference_ms,
        "vehicle_detections": vehicle_detections,
        "model_detections": model_detections,
        "vehicle_counts": vehicle_counts,
    }


def _row_to_incident(row: tuple) -> dict:
    (
        row_id,
        filename,
        status,
        confidence,
        vehicles,
        screenshot,
        pdf_report,
        alert_status,
        alert_sid,
        alert_error,
        created_at,
    ) = row
    vehicle_list = [v.strip() for v in (vehicles or "").split(",") if v.strip()]
    video_path = os.path.join("uploads", filename) if filename else ""
    video_available = bool(filename and os.path.exists(video_path))
    screenshot_available = bool(screenshot and os.path.exists(screenshot))
    pdf_available = bool(pdf_report and os.path.exists(pdf_report))
    return {
        "id": row_id,
        "incident_code": f"INC-{row_id:04d}",
        "filename": filename,
        "status": status,
        "is_accident": status == "ACCIDENT DETECTED",
        "confidence": round(float(confidence or 0.0), 2),
        "vehicles": vehicle_list,
        "screenshot": screenshot,
        "screenshot_url": _media_url("screenshots", screenshot) if screenshot_available else None,
        "pdf_report": pdf_report,
        "pdf_report_url": _media_url("reports", pdf_report) if pdf_available else None,
        "video_available": video_available,
        "video_url": f"/media/uploads/{filename}" if video_available else None,
        "annotated_video_url": _find_annotated_run_file(filename),
        "alert_status": alert_status or "not_triggered",
        "alert_sid": alert_sid,
        "alert_error": alert_error,
        "created_at": created_at,
    }


@app.get("/")
def home():
    return {
        "Project": "AI Accident Detection System",
        "Product": "AI Road Guard",
        "Status": "Running Successfully"
    }


@app.post("/upload-video")
async def upload_video(
    file: UploadFile = File(...),
    conf: float = Form(0.25),
    send_alert: bool = Form(True),
):
    t_start = time.perf_counter()
    os.makedirs("uploads", exist_ok=True)

    safe_filename = os.path.basename(file.filename or "upload.mp4")
    video_path = f"uploads/{safe_filename}"

    with open(video_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    conf_clamped = max(0.05, min(0.95, float(conf)))
    with inference_lock:
        results = model.predict(
            source=video_path,
            conf=conf_clamped,
            save=True,
            project=os.path.abspath("runs/detect"),
            name="predict"
        )

    accident_detected = False
    confidence = 0.0
    best_box_conf = 0.0
    total_model_boxes = 0

    for result in results:
        if result.probs is not None:
            predicted_class = model.names[result.probs.top1]
            confidence = float(result.probs.top1conf) * 100
            print(
                f"Prediction: {predicted_class} | Confidence: {confidence:.2f}%"
            )
            if predicted_class == "accident":
                accident_detected = True
        elif result.boxes is not None and len(result.boxes) > 0:
            total_model_boxes += len(result.boxes)
            max_conf = float(result.boxes.conf.max().item()) * 100
            if max_conf > best_box_conf:
                best_box_conf = max_conf

    if confidence == 0.0 and best_box_conf > 0.0:
        confidence = best_box_conf

    status = (
        "ACCIDENT DETECTED"
        if accident_detected
        else "NO ACCIDENT DETECTED"
    )

    ext = os.path.splitext(safe_filename)[1].lower()
    if ext in {".jpg", ".jpeg", ".png", ".bmp", ".webp"}:
        os.makedirs("screenshots", exist_ok=True)
        image_path = f"screenshots/{safe_filename}.jpg"
        img_loaded = cv2.imread(video_path)
        if img_loaded is not None:
            cv2.imwrite(image_path, img_loaded)
        else:
            image_path = None
    else:
        image_path = save_accident_frame(video_path, safe_filename)

    vehicles_detected = detect_vehicles(image_path)

    frame_inference = None
    if image_path and os.path.exists(image_path):
        frame_img = cv2.imread(image_path)
        if frame_img is not None:
            frame_inference = _run_frame_inference(frame_img, conf=conf_clamped)

    pdf_path = generate_pdf_report(
        safe_filename,
        status,
        confidence,
        vehicles_detected,
        image_path
    )

    alert_result = {
        "status": "not_triggered",
        "sid": None,
        "error": None
    }

    if accident_detected and send_alert:
        try:
            image_url = upload_to_cloudinary(image_path)
            alert_result = send_whatsapp_alert(
                image_url,
                confidence,
                vehicles_detected
            )
        except Exception as exc:
            alert_result = {
                "status": "failed",
                "sid": None,
                "error": f"Alert pipeline failed before Twilio send: {exc}"
            }

    new_id = _db_insert(
        """
        INSERT INTO accidents
        (
            filename,
            status,
            confidence,
            vehicles,
            screenshot,
            pdf_report,
            alert_status,
            alert_sid,
            alert_error
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            safe_filename,
            status,
            confidence,
            ",".join(vehicles_detected),
            image_path,
            pdf_path,
            alert_result["status"],
            alert_result["sid"],
            alert_result["error"]
        )
    )
    processing_time_sec = round(time.perf_counter() - t_start, 2)

    return {
        "id": new_id,
        "incident_code": f"INC-{new_id:04d}" if new_id else None,
        "filename": safe_filename,
        "status": status,
        "confidence": round(confidence, 2),
        "vehicles_detected": vehicles_detected,
        "result_folder": "runs/detect",
        "pdf_report": pdf_path,
        "pdf_report_url": _media_url("reports", pdf_path),
        "screenshot": image_path,
        "screenshot_url": _media_url("screenshots", image_path),
        "video_url": f"/media/uploads/{safe_filename}",
        "annotated_video_url": _find_annotated_run_file(safe_filename),
        "video_metadata": _extract_video_metadata(video_path),
        "vehicle_detections": frame_inference["vehicle_detections"] if frame_inference else [],
        "model_detections": frame_inference["model_detections"] if frame_inference else [],
        "total_model_boxes": total_model_boxes,
        "processing_time_sec": processing_time_sec,
        "alert": alert_result
    }


@app.get("/dashboard-stats")
def dashboard_stats():
    total_videos_analyzed = _db_fetchone(
        "SELECT COUNT(*) FROM accidents"
    )[0]

    total_accidents = _db_fetchone(
        "SELECT COUNT(*) FROM accidents WHERE status = 'ACCIDENT DETECTED'"
    )[0]

    total_alerts = _db_fetchone(
        """
        SELECT COUNT(*)
        FROM accidents
        WHERE alert_status IN
        ('queued', 'accepted', 'sending', 'sent', 'delivered', 'read')
        """
    )[0]

    failed_alerts = _db_fetchone(
        """
        SELECT COUNT(*)
        FROM accidents
        WHERE alert_status IN ('failed', 'undelivered')
        """
    )[0]

    vehicle_rows = _db_fetchall(
        "SELECT vehicles FROM accidents WHERE vehicles IS NOT NULL AND vehicles != ''"
    )
    vehicles_detected_count = sum(
        len([v for v in r[0].split(",") if v.strip()])
        for r in vehicle_rows
    )

    latest = _db_fetchone(
        """
        SELECT id, filename, status, confidence, vehicles, screenshot, pdf_report, alert_status, alert_sid, alert_error, created_at
        FROM accidents
        ORDER BY id DESC
        LIMIT 1
        """
    )

    avg_conf_row = _db_fetchone(
        "SELECT AVG(confidence) FROM accidents WHERE confidence > 0"
    )

    latest_confidence = round(float(latest[3]), 2) if latest and latest[3] is not None else 0.0
    avg_confidence = round(float(avg_conf_row[0]), 2) if avg_conf_row and avg_conf_row[0] is not None else 0.0

    return {
        "total_accidents": total_accidents,
        "total_videos_analyzed": total_videos_analyzed,
        "latest_confidence": latest_confidence,
        "avg_confidence": avg_confidence,
        "total_alerts": total_alerts,
        "failed_alerts": failed_alerts,
        "vehicles_detected_count": vehicles_detected_count,
        "latest_alert_status": latest[7] if latest and latest[7] else "none",
        "latest_incident": _row_to_incident(latest) if latest else None,
    }


@app.get("/api/system-health")
def system_health():
    total_rows = _db_fetchone("SELECT COUNT(*) FROM accidents")[0]
    cloudinary_configured = bool(
        os.getenv("CLOUDINARY_CLOUD_NAME")
        and os.getenv("CLOUDINARY_API_KEY")
        and os.getenv("CLOUDINARY_API_SECRET")
    )
    twilio_configured = bool(
        TWILIO_ACCOUNT_SID
        and TWILIO_AUTH_TOKEN
        and TWILIO_WHATSAPP_FROM
        and TWILIO_WHATSAPP_TO
    )

    alert_counts_rows = _db_fetchall(
        "SELECT COALESCE(alert_status, 'not_triggered'), COUNT(*) FROM accidents GROUP BY alert_status"
    )
    alert_breakdown = {row[0] or "not_triggered": row[1] for row in alert_counts_rows}

    return {
        "backend": {
            "status": "online",
            "service": "FastAPI",
            "version": "2.0.0",
        },
        "models": {
            "accident_model": {
                "loaded": model is not None,
                "path": model_path,
                "exists": os.path.exists(model_path),
                "task": getattr(model, "task", "unknown"),
                "classes": model.names if hasattr(model, "names") else {},
            },
            "vehicle_model": {
                "loaded": detection_model is not None,
                "path": "yolov8n.pt",
                "exists": os.path.exists("yolov8n.pt"),
                "task": getattr(detection_model, "task", "detect"),
                "vehicle_classes": list(VEHICLE_NAMES.values()),
            },
        },
        "database": {
            "status": "connected",
            "engine": "SQLite",
            "path": "accidents.db",
            "total_records": total_rows,
        },
        "cloudinary": {
            "status": "configured" if cloudinary_configured else "not_configured",
            "configured": cloudinary_configured,
        },
        "twilio": {
            "status": "configured" if twilio_configured else "not_configured",
            "configured": twilio_configured,
            "template_configured": bool(TWILIO_CONTENT_SID),
            "alert_breakdown": alert_breakdown,
        },
    }


@app.get("/api/incidents")
def list_incidents(
    search: str = Query(""),
    status: str = Query("all"),
    alert_status: str = Query("all"),
    sort: str = Query("newest"),
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
):
    where_clauses = []
    params: list = []

    if search.strip():
        q = f"%{search.strip()}%"
        where_clauses.append(
            "(filename LIKE ? OR status LIKE ? OR vehicles LIKE ? OR CAST(id AS TEXT) LIKE ? OR alert_sid LIKE ?)"
        )
        params.extend([q, q, q, q, q])

    if status == "accident":
        where_clauses.append("status = 'ACCIDENT DETECTED'")
    elif status == "clear":
        where_clauses.append("status != 'ACCIDENT DETECTED'")

    if alert_status == "sent":
        where_clauses.append(
            "alert_status IN ('queued', 'accepted', 'sending', 'sent', 'delivered', 'read')"
        )
    elif alert_status == "failed":
        where_clauses.append("alert_status IN ('failed', 'undelivered')")
    elif alert_status == "not_triggered":
        where_clauses.append("(alert_status IS NULL OR alert_status IN ('not_triggered', 'skipped'))")
    elif alert_status != "all":
        where_clauses.append("alert_status = ?")
        params.append(alert_status)

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

    order_map = {
        "newest": "id DESC",
        "oldest": "id ASC",
        "confidence_desc": "confidence DESC, id DESC",
        "confidence_asc": "confidence ASC, id DESC",
    }
    order_sql = order_map.get(sort, "id DESC")

    total = _db_fetchone(
        f"SELECT COUNT(*) FROM accidents {where_sql}",
        params,
    )[0]

    rows = _db_fetchall(
        f"""
        SELECT id, filename, status, confidence, vehicles, screenshot, pdf_report,
               alert_status, alert_sid, alert_error, created_at
        FROM accidents
        {where_sql}
        ORDER BY {order_sql}
        LIMIT ? OFFSET ?
        """,
        [*params, limit, offset],
    )

    return {
        "total": total,
        "items": [_row_to_incident(row) for row in rows],
    }


@app.get("/api/incidents/{incident_id}")
def get_incident(incident_id: int):
    row = _db_fetchone(
        """
        SELECT id, filename, status, confidence, vehicles, screenshot, pdf_report,
               alert_status, alert_sid, alert_error, created_at
        FROM accidents
        WHERE id = ?
        """,
        (incident_id,),
    )
    if not row:
        raise HTTPException(status_code=404, detail="Incident not found")
    item = _row_to_incident(row)
    video_path = os.path.join("uploads", item["filename"]) if item["filename"] else ""
    item["video_metadata"] = _extract_video_metadata(video_path) if item["video_available"] else {}
    return item


@app.get("/api/analytics")
def get_analytics():
    rows = _db_fetchall(
        """
        SELECT id, filename, status, confidence, vehicles, screenshot, pdf_report,
               alert_status, alert_sid, alert_error, created_at
        FROM accidents
        ORDER BY id ASC
        """
    )

    total_records = len(rows)
    accidents_detected = sum(1 for r in rows if r[2] == "ACCIDENT DETECTED")
    clear_records = total_records - accidents_detected

    non_zero_conf = [float(r[3]) for r in rows if r[3] is not None and float(r[3]) > 0]
    acc_conf = [float(r[3]) for r in rows if r[2] == "ACCIDENT DETECTED" and r[3] is not None and float(r[3]) > 0]

    vehicle_counts: dict[str, int] = {}
    total_vehicle_appearances = 0
    alert_counts: dict[str, int] = {}
    daily_map: dict[str, dict] = {}
    buckets = {
        "0-25%": 0,
        "25-50%": 0,
        "50-75%": 0,
        "75-90%": 0,
        "90-100%": 0,
    }
    unique_files: set[str] = set()

    for r in rows:
        _, fname, status, conf, vehicles, _, _, alert_status, _, _, created_at = r
        if fname:
            unique_files.add(fname)
        for v in (vehicles or "").split(","):
            v_clean = v.strip().title()
            if v_clean:
                vehicle_counts[v_clean] = vehicle_counts.get(v_clean, 0) + 1
                total_vehicle_appearances += 1

        a_key = alert_status or "not_triggered"
        alert_counts[a_key] = alert_counts.get(a_key, 0) + 1

        date_key = (created_at or "")[:10] or "Unknown"
        if date_key not in daily_map:
            daily_map[date_key] = {"date": date_key, "total": 0, "accidents": 0, "clear": 0, "alerts": 0}
        daily_map[date_key]["total"] += 1
        if status == "ACCIDENT DETECTED":
            daily_map[date_key]["accidents"] += 1
        else:
            daily_map[date_key]["clear"] += 1
        if a_key in ALLOWED_ALERT_SENT_STATUSES:
            daily_map[date_key]["alerts"] += 1

        c_val = float(conf or 0.0)
        if c_val < 25:
            buckets["0-25%"] += 1
        elif c_val < 50:
            buckets["25-50%"] += 1
        elif c_val < 75:
            buckets["50-75%"] += 1
        elif c_val < 90:
            buckets["75-90%"] += 1
        else:
            buckets["90-100%"] += 1

    vehicle_distribution = [
        {
            "name": name,
            "count": count,
            "percentage": round((count / total_vehicle_appearances) * 100, 1) if total_vehicle_appearances else 0.0,
        }
        for name, count in sorted(vehicle_counts.items(), key=lambda x: x[1], reverse=True)
    ]

    total_alerts_sent = sum(alert_counts.get(k, 0) for k in ALLOWED_ALERT_SENT_STATUSES)
    failed_alerts = alert_counts.get("failed", 0) + alert_counts.get("undelivered", 0)

    return {
        "summary": {
            "total_records": total_records,
            "accidents_detected": accidents_detected,
            "clear_records": clear_records,
            "accident_rate_pct": round((accidents_detected / total_records) * 100, 1) if total_records else 0.0,
            "avg_confidence": round(sum(non_zero_conf) / len(non_zero_conf), 2) if non_zero_conf else 0.0,
            "avg_accident_confidence": round(sum(acc_conf) / len(acc_conf), 2) if acc_conf else 0.0,
            "total_alerts_sent": total_alerts_sent,
            "failed_alerts": failed_alerts,
            "unique_files_count": len(unique_files),
            "total_vehicle_appearances": total_vehicle_appearances,
        },
        "vehicle_distribution": vehicle_distribution,
        "status_breakdown": [
            {"name": "Accident Detected", "value": accidents_detected},
            {"name": "No Accident", "value": clear_records},
        ],
        "alert_breakdown": [
            {"name": k, "value": v}
            for k, v in sorted(alert_counts.items(), key=lambda x: x[1], reverse=True)
        ],
        "daily_timeline": list(daily_map.values()),
        "confidence_distribution": [
            {"range": k, "count": v} for k, v in buckets.items()
        ],
    }


@app.get("/api/videos")
def list_available_videos():
    rows = _db_fetchall(
        """
        SELECT id, filename, status, confidence, vehicles, screenshot, pdf_report,
               alert_status, alert_sid, alert_error, created_at
        FROM accidents
        ORDER BY id DESC
        """
    )
    seen_files: set[str] = set()
    items = []
    video_exts = {".mp4", ".avi", ".mov", ".mkv", ".webm"}
    for r in rows:
        item = _row_to_incident(r)
        ext = os.path.splitext(item["filename"] or "")[1].lower()
        if item["video_available"] and ext in video_exts and item["filename"] not in seen_files:
            seen_files.add(item["filename"])
            items.append(item)
    return {"total": len(items), "items": items}


@app.get("/api/video-analytics/{incident_id}")
def get_video_analytics(incident_id: int, conf: float = Query(0.25, ge=0.05, le=0.95)):
    cache_key = (incident_id, round(conf, 2))
    if cache_key in VIDEO_ANALYTICS_CACHE:
        return VIDEO_ANALYTICS_CACHE[cache_key]

    row = _db_fetchone(
        """
        SELECT id, filename, status, confidence, vehicles, screenshot, pdf_report,
               alert_status, alert_sid, alert_error, created_at
        FROM accidents
        WHERE id = ?
        """,
        (incident_id,),
    )
    if not row:
        raise HTTPException(status_code=404, detail="Incident not found")

    incident = _row_to_incident(row)
    video_path = os.path.join("uploads", incident["filename"]) if incident["filename"] else ""
    if not os.path.exists(video_path):
        raise HTTPException(status_code=404, detail="Video file not available on disk")

    meta = _extract_video_metadata(video_path)
    if meta.get("is_image"):
        img = cv2.imread(video_path)
        inf = _run_frame_inference(img, conf=conf)
        payload = {
            "incident": incident,
            "video_metadata": {**meta, "sampled_frames": 1, "processing_duration_sec": round(inf["inference_ms"] / 1000, 3)},
            "totals": {
                "total_vehicle_detections": len(inf["vehicle_detections"]),
                "accident_model_detections": len(inf["model_detections"]),
                "avg_confidence": round(
                    sum(d["confidence"] for d in inf["vehicle_detections"]) / len(inf["vehicle_detections"]), 1
                ) if inf["vehicle_detections"] else 0.0,
                "max_confidence": max((d["confidence"] for d in inf["vehicle_detections"]), default=0.0),
            },
            "vehicle_distribution": [
                {"name": k, "count": v} for k, v in inf["vehicle_counts"].items()
            ],
            "timeline": [
                {
                    "frame_idx": 0,
                    "timestamp_sec": 0.0,
                    "timestamp_label": "00:00",
                    "vehicle_count": len(inf["vehicle_detections"]),
                    "vehicles_by_class": inf["vehicle_counts"],
                    "avg_conf": round(
                        sum(d["confidence"] for d in inf["vehicle_detections"]) / len(inf["vehicle_detections"]), 1
                    ) if inf["vehicle_detections"] else 0.0,
                    "model_boxes_count": len(inf["model_detections"]),
                    "detections": inf["vehicle_detections"],
                    "model_detections": inf["model_detections"],
                }
            ],
        }
        VIDEO_ANALYTICS_CACHE[cache_key] = payload
        return payload

    t0 = time.perf_counter()
    cap = cv2.VideoCapture(video_path)
    total_frames = max(1, meta.get("total_frames", 1))
    fps = meta.get("fps") or 25.0
    sample_count = min(14, total_frames)
    indices = sorted(set(int(i * (total_frames - 1) / max(1, sample_count - 1)) for i in range(sample_count)))

    timeline = []
    agg_vehicles: dict[str, int] = {}
    all_confs: list[float] = []
    total_vehicle_detections = 0
    total_model_detections = 0

    for frame_idx in indices:
        cap.set(cv2.CAP_PROP_POS_FRAMES, frame_idx)
        ok, frame = cap.read()
        if not ok or frame is None:
            continue
        inf = _run_frame_inference(frame, conf=conf)
        ts_sec = round(frame_idx / fps, 2) if fps > 0 else 0.0
        mins = int(ts_sec // 60)
        secs = int(ts_sec % 60)
        v_confs = [d["confidence"] for d in inf["vehicle_detections"]]
        all_confs.extend(v_confs)
        total_vehicle_detections += len(inf["vehicle_detections"])
        total_model_detections += len(inf["model_detections"])
        for k, v in inf["vehicle_counts"].items():
            agg_vehicles[k] = agg_vehicles.get(k, 0) + v

        timeline.append({
            "frame_idx": frame_idx,
            "timestamp_sec": ts_sec,
            "timestamp_label": f"{mins:02d}:{secs:02d}",
            "vehicle_count": len(inf["vehicle_detections"]),
            "vehicles_by_class": inf["vehicle_counts"],
            "avg_conf": round(sum(v_confs) / len(v_confs), 1) if v_confs else 0.0,
            "model_boxes_count": len(inf["model_detections"]),
            "detections": inf["vehicle_detections"],
            "model_detections": inf["model_detections"],
        })

    cap.release()
    processing_duration_sec = round(time.perf_counter() - t0, 2)

    payload = {
        "incident": incident,
        "video_metadata": {
            **meta,
            "sampled_frames": len(timeline),
            "processing_duration_sec": processing_duration_sec,
        },
        "totals": {
            "total_vehicle_detections": total_vehicle_detections,
            "accident_model_detections": total_model_detections,
            "avg_confidence": round(sum(all_confs) / len(all_confs), 1) if all_confs else 0.0,
            "max_confidence": round(max(all_confs), 1) if all_confs else 0.0,
        },
        "vehicle_distribution": [
            {"name": k, "count": v}
            for k, v in sorted(agg_vehicles.items(), key=lambda x: x[1], reverse=True)
        ],
        "timeline": timeline,
    }
    VIDEO_ANALYTICS_CACHE[cache_key] = payload
    return payload


@app.post("/api/detect-frame")
async def detect_frame(
    file: UploadFile = File(...),
    conf: float = Form(0.25),
):
    raw = await file.read()
    arr = np.frombuffer(raw, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status_code=400, detail="Invalid image frame")
    conf_clamped = max(0.05, min(0.95, float(conf)))
    return _run_frame_inference(img, conf=conf_clamped)


@app.get("/api/model-info")
def get_model_info():
    total_rows = _db_fetchone("SELECT COUNT(*) FROM accidents")[0]
    accidents_count = _db_fetchone(
        "SELECT COUNT(*) FROM accidents WHERE status = 'ACCIDENT DETECTED'"
    )[0]
    avg_conf = _db_fetchone(
        "SELECT AVG(confidence) FROM accidents WHERE confidence > 0"
    )[0]

    device = "cpu"
    if torch.backends.mps.is_available():
        device = "mps (Apple Silicon)"
    elif torch.cuda.is_available():
        device = f"cuda ({torch.cuda.get_device_name(0)})"

    return {
        "runtime": {
            "device": device,
            "pytorch_version": torch.__version__,
            "default_conf_threshold": 0.25,
            "input_resolution": "640x640",
        },
        "accident_model": {
            "name": "Custom YOLOv8 Road Guard Model",
            "weights_path": model_path,
            "weights_exists": os.path.exists(model_path),
            "weights_size_mb": round(os.path.getsize(model_path) / (1024 * 1024), 2) if os.path.exists(model_path) else 0,
            "task": getattr(model, "task", "unknown"),
            "classes": model.names if hasattr(model, "names") else {},
            "inference_note": "upload-video evaluates result.probs for classification ('accident') and records bounding boxes when result.boxes is populated.",
        },
        "vehicle_model": {
            "name": "YOLOv8n Object Detector (COCO)",
            "weights_path": "yolov8n.pt",
            "weights_exists": os.path.exists("yolov8n.pt"),
            "weights_size_mb": round(os.path.getsize("yolov8n.pt") / (1024 * 1024), 2) if os.path.exists("yolov8n.pt") else 0,
            "task": getattr(detection_model, "task", "detect"),
            "filtered_classes": VEHICLE_NAMES,
            "total_coco_classes": len(getattr(detection_model, "names", {})),
        },
        "measured_database_stats": {
            "total_analyzed_records": total_rows,
            "accidents_detected": accidents_count,
            "avg_recorded_confidence": round(float(avg_conf), 2) if avg_conf is not None else 0.0,
        },
        "documented_benchmarks": {
            "source": "README.md (Training & Evaluation Documentation)",
            "precision": "92.4%",
            "recall": "89.7%",
            "map_50": "94.1%",
            "inference_speed_note": "~15-20ms per frame on NVIDIA RTX 3060",
            "dataset_total_images": 10203,
            "dataset_train_images": 9071,
            "dataset_val_images": 1132,
        },
    }


@app.get("/api/reports/summary-pdf")
def download_summary_pdf():
    os.makedirs("reports", exist_ok=True)
    pdf_path = "reports/ai_road_guard_summary_report.pdf"

    analytics = get_analytics()
    summary = analytics["summary"]
    recent_rows = _db_fetchall(
        """
        SELECT id, filename, status, confidence, vehicles, alert_status, created_at
        FROM accidents
        ORDER BY id DESC
        LIMIT 15
        """
    )

    doc = SimpleDocTemplate(pdf_path)
    styles = getSampleStyleSheet()
    elements = [
        Paragraph("AI ROAD GUARD — TRAFFIC SURVEILLANCE SUMMARY REPORT", styles["Title"]),
        Spacer(1, 8),
        Paragraph(f"Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}", styles["Normal"]),
        Paragraph("Platform: Intelligent Road Safety & Traffic Surveillance Platform", styles["Normal"]),
        Spacer(1, 14),
        Paragraph("Operational Summary (Live Database Metrics)", styles["Heading2"]),
        Spacer(1, 6),
    ]

    kpi_table = Table([
        ["Metric", "Measured Value"],
        ["Total Videos Analyzed", str(summary["total_records"])],
        ["Accidents Detected", str(summary["accidents_detected"])],
        ["Clear / No Accident", str(summary["clear_records"])],
        ["Average Non-Zero Confidence", f"{summary['avg_confidence']:.2f}%"],
        ["Emergency Alerts Dispatched", str(summary["total_alerts_sent"])],
        ["Vehicle Category Appearances", str(summary["total_vehicle_appearances"])],
    ], colWidths=[240, 220])
    kpi_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#111925")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#cbd5e1")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("PADDING", (0, 0), (-1, -1), 6),
    ]))
    elements.extend([kpi_table, Spacer(1, 16), Paragraph("Recent Incident Records (Latest 15)", styles["Heading2"]), Spacer(1, 6)])

    table_data = [["ID", "Filename", "Status", "Conf.", "Vehicles", "Alert", "Timestamp"]]
    for r in recent_rows:
        table_data.append([
            f"INC-{r[0]:04d}",
            (r[1] or "")[:18],
            "ACCIDENT" if r[2] == "ACCIDENT DETECTED" else "CLEAR",
            f"{float(r[3] or 0):.1f}%",
            (r[4] or "-")[:16],
            (r[5] or "none")[:12],
            (r[6] or "")[:16],
        ])

    inc_table = Table(table_data, colWidths=[58, 92, 62, 42, 82, 62, 82])
    inc_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#151F2D")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
        ("FONTSIZE", (0, 0), (-1, -1), 7.5),
        ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("PADDING", (0, 0), (-1, -1), 4),
    ]))
    elements.append(inc_table)
    doc.build(elements)

    return FileResponse(
        pdf_path,
        media_type="application/pdf",
        filename="ai_road_guard_summary_report.pdf",
    )

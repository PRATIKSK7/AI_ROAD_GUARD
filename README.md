<div align="center">

<img src="docs/screenshots/01-command-center.png" alt="AI Road Guard — Command Center" width="100%">

# AI ROAD GUARD
### Intelligent Road Safety & Traffic Surveillance Platform

**A full-stack computer vision and traffic intelligence command platform powered by FastAPI, YOLOv8, SQLite, ReportLab, Cloudinary, and React.**

[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![PyTorch](https://img.shields.io/badge/PyTorch-YOLOv8-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white)](https://pytorch.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![OpenCV](https://img.shields.io/badge/OpenCV-5C3EE8?style=for-the-badge&logo=opencv&logoColor=white)](https://opencv.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

---

</div>

## Overview

**AI Road Guard** transforms road footage inspection, vehicle detection, incident logging, and emergency alerting into a unified smart-city transportation command platform.

Built on a dual-model **YOLOv8** backend (`weights/best.pt` + `yolov8n.pt`) and a 10-workspace **React 19 + Vite** frontend, all KPIs, incident feeds, analytics charts, evidence archives, PDF reports, and system health indicators are driven strictly by real backend state and SQLite records (`backend/accidents.db`).

---

## Implemented Workspaces & Features

1. **Command Center**: Cinematic highway surveillance hero, real-time telemetry summary, 5 SQLite-backed KPI cards with trend sparklines, stored surveillance frame preview with live YOLOv8 bounding-box overlays, recent incident feed, traffic overview charts, and live system health gauges.
2. **Live Surveillance**: CCTV-inspired video workspace supporting stored footage (`backend/uploads/`), YOLOv8 annotated outputs (`backend/runs/`), local video files, and authorized browser camera feeds with `<canvas>` bounding-box overlays, adjustable confidence threshold, playback speed controls, frame scanning, and fullscreen mode.
3. **Accident Detection**: Drag-and-drop road video/image ingestion, format validation, preview player, configurable YOLOv8 confidence threshold, opt-in Twilio WhatsApp alert toggle (disabled by default until explicitly enabled), real inference execution via `POST /upload-video`, bounding-box evidence preview, and instant PDF report download.
4. **Video Analytics**: Synchronized video playback paired with OpenCV + YOLOv8 frame-sampled detection timelines (`GET /api/video-analytics/{id}`), vehicle category distributions, and clickable timestamp pills.
5. **Incident Management & Emergency Notifications**: Searchable, filterable, sortable incident ledger (`GET /api/incidents`), rich `IncidentDetailModal` with evidence frame, video preview, and ReportLab PDF links, plus a dedicated **Emergency Notifications** timeline showing Twilio WhatsApp delivery statuses, SIDs, and error diagnostics.
6. **Traffic Intelligence**: Interactive Recharts dashboards aggregating daily analysis trends, vehicle category appearances, recorded confidence histograms, and detection outcomes from SQLite.
7. **Evidence Archive**: Filterable gallery of captured evidence frames stored in `backend/screenshots/` with modal inspection and direct PDF report links.
8. **Reports & Analytics**: One-click ReportLab system summary PDF generation (`GET /api/reports/summary-pdf`), client-side CSV ledger export, and searchable archive of all per-incident PDF reports.
9. **Model Information**: Live inspection of loaded `weights/best.pt` and `yolov8n.pt` metadata, runtime compute device (`mps` / `cuda` / `cpu`), measured SQLite metrics, and documented training benchmarks clearly separated.
10. **Settings & Connectivity Diagnostics**: Configurable backend API base URL (`VITE_API_URL` or browser `localStorage`) with live connection verification and environment status for FastAPI, SQLite, Cloudinary, and Twilio (never exposing credentials).

---

## System Architecture

```mermaid
graph TD
    subgraph "Frontend (React 19 + Vite)"
        UI[AI Road Guard 10-Workspace UI]
        HUD[Canvas Bounding-Box Overlay]
    end

    subgraph "Backend (FastAPI + Thread-Safe SQLite)"
        API[REST & Media Endpoints]
        YOLO1[Custom Model: weights/best.pt]
        YOLO2[Vehicle Detector: yolov8n.pt]
        CV[OpenCV Frame Sampler]
        PDF[ReportLab PDF Generator]
        DB[(SQLite: backend/accidents.db)]
    end

    subgraph "Optional External Services"
        CLD[Cloudinary CDN]
        TWL[Twilio WhatsApp API]
    end

    UI -->|REST / FormData| API
    HUD -->|Frame JPEG| API
    API --> YOLO1
    API --> YOLO2
    API --> CV
    API --> PDF
    API <--> DB
    API -->|Opt-in on Accident| CLD
    CLD -->|Secure Media URL| TWL
```

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **AI & Computer Vision** | PyTorch, Ultralytics YOLOv8 (`weights/best.pt`, `yolov8n.pt`), OpenCV |
| **Backend & APIs** | Python 3.10+, FastAPI, Uvicorn, SQLite (`accidents.db`), ReportLab |
| **Frontend UI** | React 19, Vite 8, Recharts, Framer Motion, React Icons, Custom CSS Design System |
| **Cloud & Alerts (Optional)** | Cloudinary SDK, Twilio WhatsApp REST API |

---

## Backend API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Service health and product metadata |
| `POST` | `/upload-video` | Run YOLOv8 inference on uploaded video/image, capture frame, detect vehicles, generate PDF, optionally send alert, and log to SQLite |
| `GET` | `/dashboard-stats` | Live KPI aggregates and latest incident record from SQLite |
| `GET` | `/api/system-health` | Live status of FastAPI, YOLOv8 models, SQLite, Cloudinary, and Twilio config |
| `GET` | `/api/incidents` | Searchable, filterable, sortable incident list |
| `GET` | `/api/incidents/{id}` | Single incident detail and video metadata |
| `GET` | `/api/analytics` | Aggregated vehicle appearances, daily timeline, confidence distribution, and alert counts |
| `GET` | `/api/videos` | Playable stored surveillance videos in `backend/uploads/` |
| `GET` | `/api/video-analytics/{id}` | Sampled OpenCV + YOLOv8 frame-level timeline for a stored video |
| `POST` | `/api/detect-frame` | Real-time single-frame bounding-box detection (`yolov8n.pt` + `best.pt`) |
| `GET` | `/api/model-info` | Live model metadata, runtime device, measured DB stats, and documented training benchmarks |
| `GET` | `/api/reports/summary-pdf` | Generates and streams a live ReportLab system summary PDF |
| `GET` | `/media/{screenshots,reports,uploads,runs}/...` | Serves stored evidence frames, PDFs, uploaded videos, and annotated YOLO outputs |

---

## Local Setup & Running

### Prerequisites
- Python 3.10+
- Node.js 18+

### 1. Environment Variables (Optional for Alerts)
Copy `.env.example` to `.env` if you want Cloudinary + Twilio WhatsApp alerts enabled:
```bash
cp .env.example .env
```
If credentials are omitted, YOLOv8 inference, PDF reporting, and incident logging continue working normally and alerts are safely skipped.

### 2. Start the FastAPI Backend
```bash
cd backend
pip install -r requirements.txt
python3 -m uvicorn main:app --host 127.0.0.1 --port 8000
```
*(If port `8000` is occupied on your machine, start on another port such as `8001` and set `VITE_API_URL=http://127.0.0.1:8001` for the frontend or update the endpoint in **Settings**.)*

### 3. Start the Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://127.0.0.1:5173/` (or build for production with `npm run build`).

---

## Testing & Verification

- **Frontend Lint**: `cd frontend && npm run lint` (`0` errors, `0` warnings)
- **Frontend Production Build**: `cd frontend && npm run build` (built cleanly with Vite 8)
- **Backend Automated Tests**: `cd backend && python3 -m pytest -v tests/test_api.py` (`9 passed` covering health, stats, incidents, 404/400 validation, analytics, video analytics, frame inference, summary PDF, and `/upload-video` with Twilio disabled)
- **End-to-End Browser Verification**: Automated Playwright verification across all 10 workspaces, desktop (`1440×900`) and mobile (`390×844`, `0px` horizontal overflow), real `.mp4` and `.jpg` uploads, live `<canvas>` YOLOv8 frame detection overlays, modal inspection, CSV export, and unreachable-backend error handling.

---

## Dataset & Documented Training Reference

The repository's training documentation records the following custom dataset split and validation reference metrics (from training configuration `custom_dataset/data.yaml` and prior evaluation):

| Split | Normal Images | Accident Images | Total |
| :--- | :--- | :--- | :--- |
| **Training** | 4,494 | 4,577 | **9,071** |
| **Validation** | 562 | 570 | **1,132** |
| **Total** | **5,056** | **5,147** | **10,203** |

Documented evaluation benchmarks: **Precision:** `92.4%` · **Recall:** `89.7%` · **mAP@0.5:** `94.1%` · **Inference Speed:** `~15-20ms per frame on NVIDIA RTX 3060`.

---

## Screenshots

| Command Center | Live Surveillance |
| :---: | :---: |
| <img src="docs/screenshots/01-command-center.png" alt="Command Center" width="100%"> | <img src="docs/screenshots/02-live-surveillance.png" alt="Live Surveillance" width="100%"> |

| Accident Detection | Video Analytics |
| :---: | :---: |
| <img src="docs/screenshots/03-accident-detection.png" alt="Accident Detection" width="100%"> | <img src="docs/screenshots/04-video-analytics.png" alt="Video Analytics" width="100%"> |

| Incident Management | Incident Detail Modal |
| :---: | :---: |
| <img src="docs/screenshots/05-incident-management.png" alt="Incident Management" width="100%"> | <img src="docs/screenshots/05b-incident-detail-modal.png" alt="Incident Detail Modal" width="100%"> |

| Emergency Notifications | Traffic Intelligence |
| :---: | :---: |
| <img src="docs/screenshots/05c-emergency-notifications.png" alt="Emergency Notifications" width="100%"> | <img src="docs/screenshots/06-traffic-intelligence.png" alt="Traffic Intelligence" width="100%"> |

| Evidence Archive | Reports & Analytics |
| :---: | :---: |
| <img src="docs/screenshots/07-evidence-archive.png" alt="Evidence Archive" width="100%"> | <img src="docs/screenshots/08-reports-analytics.png" alt="Reports & Analytics" width="100%"> |

| Model Information | Settings & Diagnostics |
| :---: | :---: |
| <img src="docs/screenshots/09-model-information.png" alt="Model Information" width="100%"> | <img src="docs/screenshots/10-settings.png" alt="Settings" width="100%"> |

<p align="center">
  <img src="docs/screenshots/11-mobile-command-center.png" alt="Mobile Command Center" width="320">
  <br>
  <em>Responsive Mobile Command Center (390×844)</em>
</p>

---

## License

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.

## Author

### Pratik S Kanoj
**Artificial Intelligence & Data Science Engineer**
- LinkedIn: [Pratik S Kanoj](https://www.linkedin.com/in/pratik-s-kanoj-a81432300/)
- GitHub: [github.com/PRATIKSK7](https://github.com/PRATIKSK7)
- Email: [pratiksk0077@gmail.com](mailto:pratiksk0077@gmail.com)

# WatchNest

WatchNest is a containerised daycare monitoring system. Staff upload classroom video or audio; AI models count the children, count every person, and detect crying. When a count is below the expected number or crying is detected, every caregiver gets an alert on their phone through [ntfy](https://ntfy.sh), and can acknowledge it from the phone or the web dashboard.

## Features

- **Headcount:** counts children in a video with a fine-tuned YOLO26m model, with median smoothing and calibration.
- **Person count:** counts everyone (children and adults) with YOLO11s.
- **Cry detection:** detects crying in audio, or in the audio track of a video, with a Cnn14 audio model.
- **Alerts:** rules for each feature, a cooldown against duplicates, and reminders until someone acknowledges.
- **Phone notifications:** a personal ntfy topic per user, with an Acknowledge button in the notification.
- **Dashboard:** React web app with live results, charts, alert history, settings and caregiver management.
- **Login:** JWT authentication with admin and caregiver roles.

## Architecture

```
browser / phone ──► nginx :80 ──► React dashboard (static files)
                        │
                        └─ /api, /health ──► backend :8000 ──► db (PostgreSQL) :5432
                                               ├──► headcount :8001 (YOLO26m + YOLO11s)
                                               ├──► cry-detection :8002 (Cnn14)
                                               └──► ntfy.sh ──► caregivers' phones
```

- Every container joins the Docker network `carbon_xps_net`. Only Nginx publishes a port.
- The backend and the AI services share a `media` volume: the backend saves an upload and sends only its path to the AI service.
- PostgreSQL data lives in the `db-data` volume.
- Containers run as non-root users, with all Linux capabilities dropped.

## Project structure

```
WatchNest/
├── ai-services/
│   ├── headcount/         FastAPI service: child count (YOLO26m) and person count (YOLO11s)
│   └── cry-detection/     FastAPI service: cry detection (Cnn14)
├── backend/               FastAPI backend, SQLAlchemy models, Alembic migrations
├── frontend/              React + Vite dashboard, Nginx config
├── deploy/                Run-only bundle that pulls prebuilt images (for another laptop)
├── scripts/               start.sh / stop.sh for local use
├── media/                 Local uploads and results (ignored by Git)
├── docker-compose.yml     Builds and runs all services
└── .env.example           Settings template
```

## Requirements

- Docker with Docker Compose v2. On Windows, use Docker Desktop with the WSL 2 backend.
- About 8 GB of RAM. The two AI containers use most of it.
- The model weights in `ai-services/headcount/weights/` and `ai-services/cry-detection/weights/`. They are too large for Git and are copied into the images at build time.
- The ntfy app on each caregiver's phone (Android or iOS).

## Quick start (build from source)

1. Create the settings file:
   ```bash
   cp .env.example .env
   ```
2. Fill in `.env`:

   | Variable | Meaning |
   |---|---|
   | `POSTGRES_PASSWORD` | Database password: any long random string |
   | `JWT_SECRET` | Secret used to sign login tokens: any long random string |
   | `NTFY_TOPIC` | Prefix for personal ntfy topics, for example `watchnest-<random>` |
   | `PUBLIC_BASE_URL` | Address phones use to reach this computer, for example `http://192.168.1.20` |
   | `WEB_PORT` | Port Nginx listens on (default `80`) |
   | `IMAGE_REPO` | Docker Hub repository for the images (default `carbon390/watchnest`) |

3. Build and start:
   ```bash
   docker compose up -d --build
   docker compose ps
   ```
4. Create the first admin:
   ```bash
   docker compose exec backend python -m app.create_user admin "Admin" --admin
   ```
5. Open `http://localhost`, log in, and create caregivers on the **Caregivers** page.

To stop it, run `docker compose down`. Data stays in the volumes; `docker compose down -v` deletes it.

## Running on another laptop (prebuilt images)

The images are published to the private Docker Hub repository `carbon390/watchnest`:

| Image | Service |
|---|---|
| `carbon390/watchnest:headcount` | Headcount and person count |
| `carbon390/watchnest:cry-detection` | Cry detection |
| `carbon390/watchnest:backend` | Backend |
| `carbon390/watchnest:nginx` | Nginx and the dashboard |

PostgreSQL uses the official `postgres:17-alpine` image.

**Publishing (developer):**
```bash
docker login
docker compose build
docker compose push
```

**Running (other laptop, in WSL or Linux):**
1. Install Docker Desktop and copy the `deploy/` folder.
2. Log in with a **read-only access token**:
   ```bash
   docker login -u carbon390
   ```
3. Start it:
   ```bash
   ./start.sh
   ```
   - The first run creates `.env` with new random passwords. Set `NTFY_TOPIC` in it and run `./start.sh` again.
   - Every run detects the laptop's Wi-Fi IP (the Windows IP when run from WSL), writes it to `PUBLIC_BASE_URL`, pulls the images and starts the containers.
4. Create the admin:
   ```bash
   docker compose exec backend python -m app.create_user admin "Admin" --admin
   ```

If the network changes, run `./start.sh` again.

## Phone alerts

1. Install the **ntfy** app.
2. On the same Wi-Fi as the computer, open `http://<computer-ip>` on the phone and log in.
3. Open **Phone alerts** and subscribe to the personal topic shown there (server `https://ntfy.sh`).
4. On **Settings**, press **Send test notification** to check it works.

The computer needs internet access that does not block ntfy.sh. The Acknowledge button in a notification works only while the phone can reach the computer, which normally means the same Wi-Fi.

## Using the dashboard

| Page | Purpose |
|---|---|
| Dashboard | Service health, latest results, open alerts and recent jobs |
| Headcount | Upload a video, see the child count and its timeline |
| Person count | Upload a video, see the person count and its timeline |
| Cry detection | Upload audio or video, see crying episodes and probabilities |
| Alerts | Alert history with filters; acknowledge alerts |
| Phone alerts | Your personal ntfy topic and how to subscribe |
| Settings | Expected children and persons, alert switches, cooldown and reminders (admin only) |
| Caregivers | Create, edit and deactivate users; reset a user's topic (admin only) |

## API

Every backend route needs a login token except `/health`, `/api/auth/login` and the phone's Acknowledge link. Interactive API docs are available at `http://localhost:8000/docs` when the backend runs outside Docker.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Database and AI service status |
| POST | `/api/auth/login` | Log in and get a token |
| GET | `/api/auth/me` | Current user |
| POST | `/api/media/video` | Upload a video for headcount |
| POST | `/api/media/person-video` | Upload a video for person count |
| POST | `/api/media/audio` | Upload audio or video for cry detection |
| GET | `/api/jobs`, `/api/jobs/{id}` | Job list and job detail, with its result |
| GET | `/api/headcount/results[/latest]` | Headcount results |
| GET | `/api/persons/results[/latest]` | Person count results |
| GET | `/api/cry/results[/latest]` | Cry detection results |
| GET | `/api/alerts`, `/api/alerts/{id}` | Alert list and detail |
| POST | `/api/alerts/{id}/acknowledge` | Acknowledge an alert |
| GET / PUT | `/api/alerts/settings` | Read or change alert settings (PUT is admin only) |
| POST | `/api/alerts/test-notification` | Send a test notification to your own topic |
| GET | `/api/notifications/subscription` | Your personal ntfy topic |
| GET / POST / PATCH | `/api/users[/{id}]` | Manage users (admin only) |
| POST | `/api/users/{id}/reset-topic` | Give a user a new ntfy topic (admin only) |

The AI services are internal only:
- **headcount:** `/v1/headcount/video`, `/v1/headcount/image`, `/v1/persons/video`, `/v1/persons/image`
- **cry-detection:** `/v1/cry/audio`

Each has a `/health` endpoint.

## Local development (without Docker)

- **AI services:**
  ```bash
  cd ai-services/headcount && uvicorn app.main:app --port 8001
  cd ai-services/cry-detection && uvicorn app.main:app --port 8002
  ```
- **Backend:** needs PostgreSQL and `backend/.env`; see `backend/.env.example`.
  ```bash
  cd backend && alembic upgrade head && uvicorn app.main:app --port 8000
  ```
- **Frontend:** Vite proxies `/api` to port 8000.
  ```bash
  cd frontend && npm install && npm run dev
  ```

## Privacy

Uploaded videos and audio show children. They are stored only in the local `media` volume and are never committed to Git. Do not publish the images with real recordings or the `.env` file.

# WatchNest — AI Daycare Monitoring & Healthcare Safety Platform

WatchNest combines computer vision child/occupancy headcount monitoring, audio cry detection, mobile push notifications (`ntfy.sh`), healthcare-grade UI/UX (`Manrope` + `Inter`), and a strict 3-tier Role-Based Access Control (RBAC) system with an exclusive **Super Admin** control plane.

## Architecture

| Service | Port | Tech Stack | Role |
| :--- | :--- | :--- | :--- |
| `frontend` | `5173` (`80` in container) | React 18, Vite, Nginx | Healthcare UI, Admin Analytics, Super Admin Console |
| `backend` | `8000` | FastAPI, SQLAlchemy 2, Alembic | REST API, JWT Auth, Server-side RBAC, Audit Logs, `ntfy` Alerts |
| `db` | `5432` | PostgreSQL 16 (`alpine`) | Users, RBAC Permissions, Audit Logs, Jobs, Alerts, Notifications |
| `headcount` | `8001` | FastAPI, Ultralytics YOLO, OpenCV | Video child headcount & total person occupancy |
| `cry-detection` | `8002` | FastAPI, PyTorch, FFmpeg | Audio baby cry detection |

## Role Hierarchy & Exclusive Super Admin RBAC

All permissions are enforced server-side against the database on every API request:

1. **Super Admin (`super_admin`)** — Exclusive access to `/super-admin/*` and `/api/super-admin/*`: Platform Overview, Admin Account Management, Role & Permission Matrix, and immutable Security Audit Logs. Exclusive permissions (`admins.manage`, `roles.manage`, `audit_logs.view`, `system.config`) cannot be delegated to lower roles.
2. **Admin (`admin`)** — Scoped operational management (caregiver directory, alert settings, reports & analytics, monitoring). Cannot view or modify Super Admin or sibling Admin accounts and cannot escalate roles.
3. **Caregiver (`caregiver`)** — Classroom monitoring uploads, alert review & acknowledgement, and personal `ntfy` mobile alert setup.

## Quick Start with Docker Compose

1. **Configure environment variables:**
   ```bash
   cp .env.example .env
   # Set POSTGRES_PASSWORD, JWT_SECRET, NTFY_TOPIC (and optionally SUPER_ADMIN_USERNAME / SUPER_ADMIN_PASSWORD)
   ```

2. **Place AI model weights (not committed to Git):**
   - `ai-services/headcount/weights/headcount_child_best.pt` + `headcount_child_config.json`
   - `ai-services/cry-detection/weights/cry_model.pt`

3. **Build and launch all services:**
   ```bash
   docker compose up --build -d
   ```
   The backend container automatically runs `alembic upgrade head`, seeds the 12 RBAC permissions, and starts Uvicorn with reverse-proxy headers enabled.

4. **Create the Super Admin account (if not bootstrapped via `.env`):**
   ```bash
   docker compose exec backend python -m app.create_user superadmin "Platform Super Admin" --super-admin
   ```

5. Open **http://localhost:5173** in your browser.

## Provisioning Additional Accounts via CLI

```bash
# Super Admin
docker compose exec backend python -m app.create_user <username> "<Full Name>" --super-admin

# Regular Admin
docker compose exec backend python -m app.create_user <username> "<Full Name>" --admin

# Caregiver
docker compose exec backend python -m app.create_user <username> "<Full Name>"
```

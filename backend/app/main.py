import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI

from app.api.deps import get_current_user, require_permission
from app.api.routes import (alerts, auth, cry_detection, headcount, health, jobs, media,
                            notifications, persons, super_admin, users)
from app.core.config import settings
from app.services.job_service import fail_interrupted_jobs
from app.services.rbac_service import bootstrap_super_admin_from_env, ensure_rbac_seeded
from app.services.reminder_service import reminder_loop

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("backend")


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings.media_root.mkdir(parents=True, exist_ok=True)
    ensure_rbac_seeded()
    bootstrap_super_admin_from_env()
    interrupted = fail_interrupted_jobs()
    if interrupted:
        log.warning("Marked %d unfinished jobs as failed", interrupted)
    reminders = asyncio.create_task(reminder_loop())
    yield
    reminders.cancel()


app = FastAPI(title="WatchNest Backend", version="1.0.0", lifespan=lifespan)

for module in (health, auth, users, alerts, super_admin):
    app.include_router(module.router)

app.include_router(media.router, dependencies=[Depends(require_permission("monitoring.upload"))])

for module in (jobs, headcount, persons, cry_detection):
    app.include_router(module.router, dependencies=[Depends(require_permission("dashboard.view"))])

app.include_router(notifications.router, dependencies=[Depends(get_current_user)])

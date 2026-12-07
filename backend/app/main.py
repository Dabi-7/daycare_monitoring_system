import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api.routes import alerts, cry_detection, headcount, health, jobs, media
from app.core.config import settings
from app.services.job_service import fail_interrupted_jobs
from app.services.reminder_service import reminder_loop

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("backend")


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings.media_root.mkdir(parents=True, exist_ok=True)
    interrupted = fail_interrupted_jobs()
    if interrupted:
        log.warning("Marked %d unfinished jobs as failed", interrupted)
    reminders = asyncio.create_task(reminder_loop())
    yield
    reminders.cancel()


app = FastAPI(title="WatchNest Backend", version="1.0.0", lifespan=lifespan)

for module in (health, media, jobs, headcount, cry_detection, alerts):
    app.include_router(module.router)

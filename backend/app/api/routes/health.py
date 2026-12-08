from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database.connection import get_db
from app.services.ai_client import is_healthy

router = APIRouter(tags=["health"])


@router.get("/health")
def health(db: Session = Depends(get_db)) -> dict:
    try:
        db.execute(text("SELECT 1"))
        database = True
    except SQLAlchemyError:
        database = False
    services = {
        "database": database,
        "headcount": is_healthy(settings.headcount_url),
        "person_count": is_healthy(settings.headcount_url, "person_model_loaded"),
        "cry_detection": is_healthy(settings.cry_url),
    }
    return {"status": "ok" if all(services.values()) else "degraded", "services": services}

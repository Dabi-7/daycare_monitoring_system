from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models import CryResult
from app.schemas.detection import CryResultOut

router = APIRouter(prefix="/api/cry", tags=["cry detection"])


@router.get("/results", response_model=list[CryResultOut])
def get_results(limit: int = Query(20, ge=1, le=200),
                db: Session = Depends(get_db)) -> list[CryResult]:
    return list(db.scalars(select(CryResult).order_by(CryResult.id.desc()).limit(limit)))


@router.get("/results/latest", response_model=CryResultOut)
def get_latest(db: Session = Depends(get_db)) -> CryResult:
    result = db.scalars(select(CryResult).order_by(CryResult.id.desc()).limit(1)).first()
    if result is None:
        raise HTTPException(404, "No cry detection results yet")
    return result

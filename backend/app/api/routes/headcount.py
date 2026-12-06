from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models import HeadcountResult
from app.schemas.detection import HeadcountResultOut

router = APIRouter(prefix="/api/headcount", tags=["headcount"])


@router.get("/results", response_model=list[HeadcountResultOut])
def get_results(limit: int = Query(20, ge=1, le=200),
                db: Session = Depends(get_db)) -> list[HeadcountResult]:
    return list(db.scalars(select(HeadcountResult).order_by(HeadcountResult.id.desc()).limit(limit)))


@router.get("/results/latest", response_model=HeadcountResultOut)
def get_latest(db: Session = Depends(get_db)) -> HeadcountResult:
    result = db.scalars(select(HeadcountResult).order_by(HeadcountResult.id.desc()).limit(1)).first()
    if result is None:
        raise HTTPException(404, "No headcount results yet")
    return result

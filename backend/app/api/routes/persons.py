from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models import PersonResult
from app.schemas.detection import PersonResultOut

router = APIRouter(prefix="/api/persons", tags=["persons"])


@router.get("/results", response_model=list[PersonResultOut])
def get_results(limit: int = Query(20, ge=1, le=200),
                db: Session = Depends(get_db)) -> list[PersonResult]:
    return list(db.scalars(select(PersonResult).order_by(PersonResult.id.desc()).limit(limit)))


@router.get("/results/latest", response_model=PersonResultOut)
def get_latest(db: Session = Depends(get_db)) -> PersonResult:
    result = db.scalars(select(PersonResult).order_by(PersonResult.id.desc()).limit(1)).first()
    if result is None:
        raise HTTPException(404, "No person count results yet")
    return result

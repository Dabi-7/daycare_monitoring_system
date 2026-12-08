from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models import Job
from app.schemas.job import JobDetail, JobOut
from app.services.job_service import list_jobs

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


@router.get("", response_model=list[JobOut])
def get_jobs(job_type: str | None = Query(None, pattern="^(headcount|cry|person)$"),
             status: str | None = Query(None, pattern="^(queued|processing|done|failed)$"),
             limit: int = Query(50, ge=1, le=200),
             db: Session = Depends(get_db)) -> list[Job]:
    return list_jobs(db, job_type, status, limit)


@router.get("/{job_id}", response_model=JobDetail)
def get_job(job_id: int, db: Session = Depends(get_db)) -> Job:
    job = db.get(Job, job_id)
    if job is None:
        raise HTTPException(404, f"Job {job_id} not found")
    return job

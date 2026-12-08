from fastapi import APIRouter, BackgroundTasks, Depends, File, UploadFile
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models import JobType
from app.schemas.job import JobOut
from app.services.job_service import create_media_and_job, run_job
from app.services.storage_service import save_upload

router = APIRouter(prefix="/api/media", tags=["media"])


async def upload_and_queue(file: UploadFile, kind: str, job_type: str, db: Session,
                           tasks: BackgroundTasks) -> JobOut:
    stored_path, size = await save_upload(file, kind)
    job = create_media_and_job(db, kind, file.filename or "", stored_path, size, job_type)
    tasks.add_task(run_job, job.id)
    return JobOut.model_validate(job)


@router.post("/video", response_model=JobOut, status_code=202)
async def upload_video(tasks: BackgroundTasks, file: UploadFile = File(...),
                       db: Session = Depends(get_db)) -> JobOut:
    return await upload_and_queue(file, "video", JobType.HEADCOUNT, db, tasks)


@router.post("/person-video", response_model=JobOut, status_code=202)
async def upload_person_video(tasks: BackgroundTasks, file: UploadFile = File(...),
                              db: Session = Depends(get_db)) -> JobOut:
    return await upload_and_queue(file, "video", JobType.PERSON, db, tasks)


@router.post("/audio", response_model=JobOut, status_code=202)
async def upload_audio(tasks: BackgroundTasks, file: UploadFile = File(...),
                       db: Session = Depends(get_db)) -> JobOut:
    return await upload_and_queue(file, "audio", JobType.CRY, db, tasks)

import logging

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.database.base import utcnow
from app.database.connection import SessionLocal
from app.models import CryResult, HeadcountResult, Job, JobStatus, JobType, MediaFile, PersonResult
from app.services.ai_client import AIServiceError
from app.services.alert_service import create_alerts
from app.services.cry_detection_client import detect_cry
from app.services.headcount_client import count_children
from app.services.notification_service import notify
from app.services.person_client import count_persons

log = logging.getLogger("jobs")


def create_media_and_job(db: Session, kind: str, original_name: str, stored_path: str,
                         size_bytes: int, job_type: str) -> Job:
    media = MediaFile(kind=kind, original_name=original_name, stored_path=stored_path,
                      size_bytes=size_bytes)
    job = Job(media=media, job_type=job_type)
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


def build_headcount_result(job_id: int, data: dict) -> HeadcountResult:
    summary, video = data["summary"], data["video"]
    return HeadcountResult(
        job_id=job_id,
        children_median=summary["children_median"],
        children_min=summary["children_min"],
        children_max=summary["children_max"],
        children_final=summary["children_final"],
        duration_sec=video["duration_sec"],
        frames_analysed=video["frames_analysed"],
        processing_sec=data["processing_sec"],
        annotated_video_path=data.get("annotated_video_path"),
        timeline=data["timeline"],
    )


def build_person_result(job_id: int, data: dict) -> PersonResult:
    summary, video = data["summary"], data["video"]
    return PersonResult(
        job_id=job_id,
        persons_median=summary["persons_median"],
        persons_min=summary["persons_min"],
        persons_max=summary["persons_max"],
        persons_final=summary["persons_final"],
        duration_sec=video["duration_sec"],
        frames_analysed=video["frames_analysed"],
        processing_sec=data["processing_sec"],
        annotated_video_path=data.get("annotated_video_path"),
        timeline=data["timeline"],
    )


def build_cry_result(job_id: int, data: dict) -> CryResult:
    summary, audio = data["summary"], data["audio"]
    return CryResult(
        job_id=job_id,
        cry_detected=summary["cry_detected"],
        event_count=summary["event_count"],
        cry_seconds=summary["cry_seconds"],
        max_probability=summary["max_probability"],
        duration_sec=audio["duration_sec"],
        processing_sec=data["processing_sec"],
        events=data["events"],
        timeline=data["timeline"],
    )


def run_job(job_id: int) -> None:
    with SessionLocal() as db:
        job = db.get(Job, job_id)
        if job is None:
            return
        job.status = JobStatus.PROCESSING
        job.started_at = utcnow()
        db.commit()

        result = None
        try:
            if job.job_type == JobType.HEADCOUNT:
                result = build_headcount_result(job.id, count_children(job.media.stored_path))
            elif job.job_type == JobType.PERSON:
                result = build_person_result(job.id, count_persons(job.media.stored_path))
            else:
                result = build_cry_result(job.id, detect_cry(job.media.stored_path))
            db.add(result)
            job.status = JobStatus.DONE
        except (AIServiceError, KeyError, TypeError) as exc:
            db.rollback()
            job.status = JobStatus.FAILED
            job.error = str(exc)[:2000]
            log.warning("Job %s failed: %s", job.id, exc)
        job.finished_at = utcnow()
        db.commit()
        log.info("Job %s (%s) finished with status %s", job.id, job.job_type, job.status)

        if result is not None:
            raise_alerts(db, job, result)


def raise_alerts(db: Session, job: Job, result: HeadcountResult | CryResult | PersonResult) -> None:
    try:
        for alert in create_alerts(db, job, result):
            notify(db, alert)
            log.info("Alert %s (%s) raised for job %s", alert.id, alert.alert_type, job.id)
    except Exception:
        db.rollback()
        log.exception("Could not raise alerts for job %s", job.id)


def fail_interrupted_jobs() -> int:
    with SessionLocal() as db:
        result = db.execute(
            update(Job)
            .where(Job.status.in_([JobStatus.QUEUED, JobStatus.PROCESSING]))
            .values(status=JobStatus.FAILED, error="Interrupted by a backend restart",
                    finished_at=utcnow())
        )
        db.commit()
        return result.rowcount


def list_jobs(db: Session, job_type: str | None, status: str | None, limit: int) -> list[Job]:
    query = select(Job).order_by(Job.id.desc()).limit(limit)
    if job_type:
        query = query.where(Job.job_type == job_type)
    if status:
        query = query.where(Job.status == status)
    return list(db.scalars(query))

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Alert, AlertSettings, AlertType, CryResult, HeadcountResult, Job
from app.schemas.alert import AlertSettingsUpdate


def get_settings(db: Session) -> AlertSettings:
    row = db.get(AlertSettings, 1)
    if row is None:
        row = AlertSettings(id=1, headcount_alerts=True, cry_alerts=True)
        db.add(row)
        db.commit()
    return row


def update_settings(db: Session, data: AlertSettingsUpdate) -> AlertSettings:
    row = get_settings(db)
    row.expected_children = data.expected_children
    row.headcount_alerts = data.headcount_alerts
    row.cry_alerts = data.cry_alerts
    db.commit()
    return row


def headcount_alert(job: Job, result: HeadcountResult, cfg: AlertSettings) -> Alert | None:
    expected, seen = cfg.expected_children, result.children_final
    if not cfg.headcount_alerts or expected is None or seen >= expected:
        return None
    return Alert(
        job_id=job.id,
        alert_type=AlertType.HEADCOUNT,
        title="Headcount below expected",
        message=f"{seen} of {expected} children detected, {expected - seen} missing "
                f"(video: {job.media.original_name}).",
    )


def cry_alert(job: Job, result: CryResult, cfg: AlertSettings) -> Alert | None:
    if not cfg.cry_alerts or not result.cry_detected:
        return None
    return Alert(
        job_id=job.id,
        alert_type=AlertType.CRY,
        title="Crying detected",
        message=f"{result.event_count} crying episode(s), {result.cry_seconds:g} s in total, "
                f"confidence {result.max_probability:.0%} (audio: {job.media.original_name}).",
    )


def create_alerts(db: Session, job: Job, result: HeadcountResult | CryResult) -> list[Alert]:
    cfg = get_settings(db)
    if isinstance(result, HeadcountResult):
        alert = headcount_alert(job, result, cfg)
    else:
        alert = cry_alert(job, result, cfg)
    if alert is None:
        return []
    db.add(alert)
    db.commit()
    return [alert]


def list_alerts(db: Session, alert_type: str | None, status: str | None, limit: int) -> list[Alert]:
    query = select(Alert).order_by(Alert.id.desc()).limit(limit)
    if alert_type:
        query = query.where(Alert.alert_type == alert_type)
    if status:
        query = query.where(Alert.status == status)
    return list(db.scalars(query))

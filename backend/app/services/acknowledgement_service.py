from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.database.base import utcnow
from app.models import Alert, AlertStatus


def acknowledge(db: Session, alert_id: int, acknowledged_by: str | None) -> Alert:
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise HTTPException(404, f"Alert {alert_id} not found")
    if alert.status == AlertStatus.ACKNOWLEDGED:
        raise HTTPException(409, f"Alert {alert_id} was already acknowledged")
    alert.status = AlertStatus.ACKNOWLEDGED
    alert.acknowledged_at = utcnow()
    alert.acknowledged_by = acknowledged_by
    db.commit()
    return alert

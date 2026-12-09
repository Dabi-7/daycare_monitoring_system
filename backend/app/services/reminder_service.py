import asyncio
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database.base import utcnow
from app.database.connection import SessionLocal
from app.models import Alert, AlertSettings, AlertStatus
from app.services.alert_service import get_settings
from app.services.notification_service import notify

log = logging.getLogger("reminders")

CHECK_EVERY_SEC = 30


def due_alerts(db: Session, cfg: AlertSettings) -> list[Alert]:
    if cfg.reminder_minutes <= 0 or cfg.max_reminders <= 0:
        return []
    query = select(Alert).where(Alert.status == AlertStatus.OPEN,
                                Alert.reminder_count < cfg.max_reminders)
    now, step = utcnow(), timedelta(minutes=cfg.reminder_minutes)
    return [alert for alert in db.scalars(query) if now >= last_sent_at(alert) + step]


def last_sent_at(alert: Alert) -> datetime:
    ts = alert.notifications[-1].created_at if alert.notifications else alert.created_at
    return ts if ts.tzinfo is not None else ts.replace(tzinfo=timezone.utc)


def send_due_reminders() -> int:
    with SessionLocal() as db:
        alerts = due_alerts(db, get_settings(db))
        for alert in alerts:
            alert.reminder_count += 1
            db.commit()
            notify(db, alert)
            log.info("Reminder %s sent for alert %s", alert.reminder_count, alert.id)
        return len(alerts)


async def reminder_loop() -> None:
    while True:
        try:
            await asyncio.to_thread(send_due_reminders)
        except Exception:
            log.exception("Reminder check failed")
        await asyncio.sleep(CHECK_EVERY_SEC)

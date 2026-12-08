import logging

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_token
from app.database.connection import SessionLocal
from app.integrations import ntfy
from app.models import Alert, AlertType, Notification, NotificationStatus

log = logging.getLogger("notifications")

PRIORITY = {AlertType.HEADCOUNT: "urgent", AlertType.CRY: "high"}
TAGS = {AlertType.HEADCOUNT: ("rotating_light",), AlertType.CRY: ("baby",)}


def sequence_id(alert: Alert) -> str:
    return f"watchnest-alert-{alert.id}"


def acknowledge_actions(alert: Alert) -> tuple[dict, ...]:
    if not settings.public_base_url:
        return ()
    url = f"{settings.public_base_url}/api/alerts/{alert.id}/acknowledge"
    token = create_token(f"alert:{alert.id}", "ack", settings.ack_link_hours * 60)
    return (ntfy.http_action("Acknowledge", url, {}, {"Authorization": f"Bearer {token}"}),)


def title_for(alert: Alert) -> str:
    if alert.reminder_count:
        return f"WatchNest reminder {alert.reminder_count}: {alert.title}"
    return f"WatchNest: {alert.title}"


def notify(db: Session, alert: Alert) -> Notification:
    if not ntfy.is_configured():
        status, error = NotificationStatus.SKIPPED, "NTFY_TOPIC is not set"
    else:
        try:
            priority = "urgent" if alert.reminder_count else PRIORITY[alert.alert_type]
            ntfy.send(title_for(alert), alert.message, priority, TAGS[alert.alert_type],
                      acknowledge_actions(alert), sequence_id(alert))
            status, error = NotificationStatus.SENT, None
        except ntfy.NtfyError as exc:
            status, error = NotificationStatus.FAILED, str(exc)[:1000]
            log.warning("Alert %s notification failed: %s", alert.id, exc)
    notification = Notification(alert_id=alert.id, status=status, error=error)
    db.add(notification)
    db.commit()
    return notification


def send_acknowledged(alert_id: int) -> None:
    with SessionLocal() as db:
        alert = db.get(Alert, alert_id)
        if alert is None or not ntfy.is_configured():
            return
        who = alert.acknowledged_by or "a caregiver"
        when = alert.acknowledged_at.astimezone().strftime("%H:%M")
        try:
            ntfy.send(f"WatchNest: Acknowledged - {alert.title}",
                      f"Acknowledged by {who} at {when}. {alert.message}", "low",
                      ("white_check_mark",), sequence_id=sequence_id(alert))
            status, error = NotificationStatus.SENT, None
        except ntfy.NtfyError as exc:
            status, error = NotificationStatus.FAILED, str(exc)[:1000]
            log.warning("Alert %s acknowledged update failed: %s", alert.id, exc)
        db.add(Notification(alert_id=alert.id, status=status, error=error))
        db.commit()


def send_test() -> None:
    if not ntfy.is_configured():
        raise ntfy.NtfyError("NTFY_TOPIC is not set")
    ntfy.send("WatchNest: test", "Notifications are working.", "default", ("white_check_mark",))

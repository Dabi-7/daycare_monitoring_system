import logging

from sqlalchemy.orm import Session

from app.core.config import settings
from app.integrations import ntfy
from app.models import Alert, AlertType, Notification, NotificationStatus

log = logging.getLogger("notifications")

PRIORITY = {AlertType.HEADCOUNT: "urgent", AlertType.CRY: "high"}
TAGS = {AlertType.HEADCOUNT: ("rotating_light",), AlertType.CRY: ("baby",)}


def acknowledge_actions(alert: Alert) -> tuple[dict, ...]:
    if not settings.public_base_url:
        return ()
    url = f"{settings.public_base_url}/api/alerts/{alert.id}/acknowledge"
    return (ntfy.http_action("Acknowledge", url, {"acknowledged_by": "Caregiver (phone)"}),)


def notify(db: Session, alert: Alert) -> Notification:
    if not ntfy.is_configured():
        status, error = NotificationStatus.SKIPPED, "NTFY_TOPIC is not set"
    else:
        try:
            ntfy.send(f"WatchNest: {alert.title}", alert.message, PRIORITY[alert.alert_type],
                      TAGS[alert.alert_type], acknowledge_actions(alert))
            status, error = NotificationStatus.SENT, None
        except ntfy.NtfyError as exc:
            status, error = NotificationStatus.FAILED, str(exc)[:1000]
            log.warning("Alert %s notification failed: %s", alert.id, exc)
    notification = Notification(alert_id=alert.id, status=status, error=error)
    db.add(notification)
    db.commit()
    return notification


def send_test() -> None:
    if not ntfy.is_configured():
        raise ntfy.NtfyError("NTFY_TOPIC is not set")
    ntfy.send("WatchNest: test", "Notifications are working.", "default", ("white_check_mark",))

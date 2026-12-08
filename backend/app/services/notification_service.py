import logging

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_token
from app.database.connection import SessionLocal
from app.integrations import ntfy
from app.models import Alert, AlertType, Notification, NotificationStatus, User
from app.services.user_service import active_users, topic_for

log = logging.getLogger("notifications")

PRIORITY = {AlertType.HEADCOUNT: "urgent", AlertType.PERSON: "urgent", AlertType.CRY: "high"}
TAGS = {AlertType.HEADCOUNT: ("rotating_light",), AlertType.PERSON: ("busts_in_silhouette",),
        AlertType.CRY: ("baby",)}


def sequence_id(alert: Alert) -> str:
    return f"watchnest-alert-{alert.id}"


def acknowledge_actions(alert: Alert, user: User) -> tuple[dict, ...]:
    if not settings.public_base_url:
        return ()
    url = f"{settings.public_base_url}/api/alerts/{alert.id}/acknowledge"
    token = create_token(f"alert:{alert.id}", "ack", settings.ack_link_hours * 60, uid=user.id)
    return (ntfy.http_action("Acknowledge", url, {}, {"Authorization": f"Bearer {token}"}),)


def title_for(alert: Alert) -> str:
    if alert.reminder_count:
        return f"WatchNest reminder {alert.reminder_count}: {alert.title}"
    return f"WatchNest: {alert.title}"


def send_to_users(db: Session, alert: Alert, build) -> None:
    users = active_users(db) if ntfy.is_configured() else []
    if not users:
        reason = "No active users" if ntfy.is_configured() else "NTFY_TOPIC is not set"
        db.add(Notification(alert_id=alert.id, status=NotificationStatus.SKIPPED, error=reason))
    for user in users:
        try:
            title, message, priority, tags, actions = build(user)
            ntfy.send(topic_for(db, user), title, message, priority, tags, actions,
                      sequence_id(alert))
            status, error = NotificationStatus.SENT, None
        except ntfy.NtfyError as exc:
            status, error = NotificationStatus.FAILED, str(exc)[:1000]
            log.warning("Alert %s to user %s failed: %s", alert.id, user.id, exc)
        db.add(Notification(alert_id=alert.id, user_id=user.id, status=status, error=error))
    db.commit()


def notify(db: Session, alert: Alert) -> None:
    priority = "urgent" if alert.reminder_count else PRIORITY[alert.alert_type]
    send_to_users(db, alert, lambda user: (title_for(alert), alert.message, priority,
                                           TAGS[alert.alert_type],
                                           acknowledge_actions(alert, user)))


def send_acknowledged(alert_id: int) -> None:
    with SessionLocal() as db:
        alert = db.get(Alert, alert_id)
        if alert is None:
            return
        who = alert.acknowledged_by or "a caregiver"
        when = alert.acknowledged_at.astimezone().strftime("%H:%M")
        send_to_users(db, alert, lambda user: (f"WatchNest: Acknowledged - {alert.title}",
                                               f"Acknowledged by {who} at {when}. {alert.message}",
                                               "low", ("white_check_mark",), ()))


def send_test(db: Session, user: User) -> None:
    if not ntfy.is_configured():
        raise ntfy.NtfyError("NTFY_TOPIC is not set")
    ntfy.send(topic_for(db, user), "WatchNest: test",
              f"Notifications are working for {user.full_name}.", "default", ("white_check_mark",))

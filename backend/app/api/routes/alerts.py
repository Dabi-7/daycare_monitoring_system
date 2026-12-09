from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from sqlalchemy.orm import Session

from app.api.deps import acknowledger_name, get_current_user, require_permission
from app.database.connection import get_db
from app.integrations.ntfy import NtfyError
from app.models import Alert, AlertSettings, User
from app.schemas.alert import AlertOut, AlertSettingsOut, AlertSettingsUpdate
from app.services.acknowledgement_service import acknowledge
from app.services.alert_service import get_settings, list_alerts, update_settings
from app.services.audit_service import log_audit
from app.services.notification_service import send_acknowledged, send_test

router = APIRouter(prefix="/api/alerts", tags=["alerts"])
logged_in = [Depends(get_current_user)]


@router.get("", response_model=list[AlertOut], dependencies=[Depends(require_permission("alerts.view"))])
def get_alerts(alert_type: str | None = Query(None, pattern="^(headcount|cry|person)$"),
               status: str | None = Query(None, pattern="^(open|acknowledged)$"),
               limit: int = Query(50, ge=1, le=200),
               db: Session = Depends(get_db)) -> list[Alert]:
    return list_alerts(db, alert_type, status, limit)


@router.get("/settings", response_model=AlertSettingsOut, dependencies=logged_in)
def read_settings(db: Session = Depends(get_db)) -> AlertSettings:
    return get_settings(db)


@router.put("/settings", response_model=AlertSettingsOut)
def write_settings(
    data: AlertSettingsUpdate,
    request: Request,
    actor: User = Depends(require_permission("settings.manage")),
    db: Session = Depends(get_db),
) -> AlertSettings:
    updated = update_settings(db, data)
    log_audit(
        db, actor=actor, action="settings.update",
        target_resource="alert_settings:1", outcome="success",
        details=(
            f"expected_children={updated.expected_children}, "
            f"expected_persons={updated.expected_persons}, "
            f"cooldown={updated.cooldown_minutes}m, "
            f"reminders={updated.reminder_minutes}m/{updated.max_reminders}"
        ),
        request=request,
    )
    return updated


@router.post("/test-notification")
def test_notification(user: User = Depends(get_current_user),
                      db: Session = Depends(get_db)) -> dict:
    try:
        send_test(db, user)
    except NtfyError as exc:
        raise HTTPException(502, str(exc)) from exc
    return {"sent": True}


@router.get("/{alert_id}", response_model=AlertOut, dependencies=[Depends(require_permission("alerts.view"))])
def get_alert(alert_id: int, db: Session = Depends(get_db)) -> Alert:
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise HTTPException(404, f"Alert {alert_id} not found")
    return alert


@router.post("/{alert_id}/acknowledge", response_model=AlertOut)
def acknowledge_alert(alert_id: int, tasks: BackgroundTasks,
                      name: str = Depends(acknowledger_name),
                      db: Session = Depends(get_db)) -> Alert:
    alert = acknowledge(db, alert_id, name)
    tasks.add_task(send_acknowledged, alert.id)
    return alert

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError
from sqlalchemy.orm import Session

from app.core.security import decode_token
from app.database.connection import get_db
from app.models import User, UserRole
from app.services.audit_service import log_audit
from app.services.rbac_service import has_permission

bearer = HTTPBearer(auto_error=False)
PHONE_ACKNOWLEDGER = "Caregiver (phone)"


def unauthorized(detail: str) -> HTTPException:
    return HTTPException(401, detail, headers={"WWW-Authenticate": "Bearer"})


def token_payload(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)) -> dict:
    if credentials is None:
        raise unauthorized("Not logged in")
    try:
        return decode_token(credentials.credentials)
    except InvalidTokenError:
        raise unauthorized("Session expired or invalid, please log in again") from None


def user_from_payload(payload: dict, db: Session) -> User:
    if payload.get("scope") != "user":
        raise unauthorized("A user login is required")
    user = db.get(User, int(payload["sub"]))
    if user is None or not user.is_active:
        raise unauthorized("This account is not active")
    return user


def get_current_user(payload: dict = Depends(token_payload), db: Session = Depends(get_db)) -> User:
    return user_from_payload(payload, db)


def require_super_admin(
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    if user.role != UserRole.SUPER_ADMIN:
        log_audit(
            db,
            actor=user,
            action="auth.forbidden",
            target_resource=f"{request.method} {request.url.path}",
            outcome="denied",
            details=f"Role '{user.role}' attempted to access Super Admin exclusive endpoint",
            request=request,
        )
        raise HTTPException(403, "Super Admin privileges are required for this action")
    return user


def require_permission(code: str):
    def dependency(
        request: Request,
        user: User = Depends(get_current_user),
        db: Session = Depends(get_db),
    ) -> User:
        if not has_permission(db, user, code):
            log_audit(
                db,
                actor=user,
                action="auth.forbidden",
                target_resource=f"{request.method} {request.url.path}",
                outcome="denied",
                details=f"Missing required permission '{code}' (role: '{user.role}')",
                request=request,
            )
            raise HTTPException(403, f"Insufficient permissions (requires '{code}')")
        return user

    return dependency


def require_admin(
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> User:
    if user.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        log_audit(
            db,
            actor=user,
            action="auth.forbidden",
            target_resource=f"{request.method} {request.url.path}",
            outcome="denied",
            details=f"Role '{user.role}' attempted to access admin endpoint",
            request=request,
        )
        raise HTTPException(403, "Administrator privileges are required")
    return user


def acknowledger_name(
    alert_id: int,
    payload: dict = Depends(token_payload),
    db: Session = Depends(get_db),
) -> str:
    if payload.get("scope") == "ack":
        if payload.get("sub") != f"alert:{alert_id}":
            raise HTTPException(403, "This link cannot acknowledge that alert")
        user = db.get(User, payload["uid"]) if "uid" in payload else None
        if user is not None and not user.is_active:
            raise HTTPException(403, "This account is not active")
        if user is not None and not has_permission(db, user, "alerts.acknowledge"):
            raise HTTPException(403, "Insufficient permissions to acknowledge alerts")
        return f"{user.full_name} (phone)" if user else PHONE_ACKNOWLEDGER
    user = user_from_payload(payload, db)
    if not has_permission(db, user, "alerts.acknowledge"):
        raise HTTPException(403, "Insufficient permissions to acknowledge alerts")
    return user.full_name

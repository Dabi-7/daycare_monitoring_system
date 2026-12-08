from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError
from sqlalchemy.orm import Session

from app.core.security import decode_token
from app.database.connection import get_db
from app.models import User, UserRole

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


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != UserRole.ADMIN:
        raise HTTPException(403, "Only an admin can do this")
    return user


def acknowledger_name(alert_id: int, payload: dict = Depends(token_payload),
                      db: Session = Depends(get_db)) -> str:
    if payload.get("scope") == "ack":
        if payload.get("sub") != f"alert:{alert_id}":
            raise HTTPException(403, "This link cannot acknowledge that alert")
        user = db.get(User, payload["uid"]) if "uid" in payload else None
        if user is not None and not user.is_active:
            raise HTTPException(403, "This account is not active")
        return f"{user.full_name} (phone)" if user else PHONE_ACKNOWLEDGER
    return user_from_payload(payload, db).full_name

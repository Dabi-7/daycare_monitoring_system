from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.security import create_token
from app.database.connection import get_db
from app.models import User
from app.schemas.user import LoginRequest, TokenOut, UserOut
from app.services.audit_service import log_audit
from app.services.rbac_service import effective_permissions
from app.services.user_service import authenticate

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _user_out(db: Session, user: User) -> UserOut:
    return UserOut(
        id=user.id,
        username=user.username,
        full_name=user.full_name,
        role=user.role,
        is_active=user.is_active,
        created_at=user.created_at,
        permissions=effective_permissions(db, user),
    )


@router.post("/login", response_model=TokenOut)
def login(data: LoginRequest, request: Request, db: Session = Depends(get_db)) -> TokenOut:
    user = authenticate(db, data.username, data.password)
    if user is None:
        log_audit(
            db, actor=None, actor_username_override=data.username.strip().lower()[:50],
            action="auth.login_failed", target_resource="POST /api/auth/login",
            outcome="failed", details="Invalid username, password, or inactive account",
            request=request,
        )
        raise HTTPException(401, "Invalid username or password")
    token = create_token(str(user.id), "user", settings.token_expire_minutes)
    return TokenOut(access_token=token, user=_user_out(db, user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> UserOut:
    return _user_out(db, user)

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.api.deps import require_permission
from app.database.connection import get_db
from app.models import User
from app.schemas.user import UserCreate, UserOut, UserUpdate
from app.services.audit_service import log_audit
from app.services.rbac_service import effective_permissions
from app.services.user_service import create_user, list_users, reset_topic, update_user

router = APIRouter(prefix="/api/users", tags=["users"])


def _serialize(db: Session, user: User) -> UserOut:
    return UserOut(
        id=user.id,
        username=user.username,
        full_name=user.full_name,
        role=user.role,
        is_active=user.is_active,
        created_at=user.created_at,
        permissions=effective_permissions(db, user),
    )


@router.get("", response_model=list[UserOut])
def get_users(
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("caregivers.view")),
) -> list[UserOut]:
    return [_serialize(db, u) for u in list_users(db, actor)]


@router.post("", response_model=UserOut, status_code=201)
def add_user(
    data: UserCreate,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("caregivers.manage")),
) -> UserOut:
    try:
        user = create_user(db, data, actor=actor)
    except HTTPException as exc:
        if exc.status_code == 403:
            log_audit(
                db, actor=actor, action="auth.forbidden",
                target_resource=f"user:{data.username}", outcome="denied",
                details=f"Attempted to create role '{data.role}': {exc.detail}",
                request=request,
            )
        raise
    log_audit(
        db, actor=actor, action="user.create",
        target_resource=f"user:{user.id} ({user.username})",
        outcome="success", details=f"Created {user.role} account", request=request,
    )
    return _serialize(db, user)


@router.patch("/{user_id}", response_model=UserOut)
def edit_user(
    user_id: int,
    data: UserUpdate,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("caregivers.manage")),
) -> UserOut:
    try:
        user = update_user(db, user_id, data, actor)
    except HTTPException as exc:
        if exc.status_code == 403:
            log_audit(
                db, actor=actor, action="auth.forbidden",
                target_resource=f"user:{user_id}", outcome="denied",
                details=exc.detail, request=request,
            )
        raise
    changed = [
        k for k in ("full_name", "role", "is_active") if getattr(data, k) is not None
    ]
    if data.password is not None:
        changed.append("password_reset")
    log_audit(
        db, actor=actor, action="user.update",
        target_resource=f"user:{user.id} ({user.username})",
        outcome="success", details=f"Updated fields: {', '.join(changed) or 'none'}",
        request=request,
    )
    return _serialize(db, user)


@router.post("/{user_id}/reset-topic", response_model=UserOut)
def new_user_topic(
    user_id: int,
    request: Request,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("caregivers.manage")),
) -> UserOut:
    try:
        user = reset_topic(db, user_id, actor=actor)
    except HTTPException as exc:
        if exc.status_code == 403:
            log_audit(
                db, actor=actor, action="auth.forbidden",
                target_resource=f"user:{user_id}/reset-topic", outcome="denied",
                details=exc.detail, request=request,
            )
        raise
    log_audit(
        db, actor=actor, action="topic.reset",
        target_resource=f"user:{user.id} ({user.username})",
        outcome="success", details="Rotated personal ntfy topic", request=request,
    )
    return _serialize(db, user)

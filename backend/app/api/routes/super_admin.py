from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import require_super_admin
from app.core.config import settings
from app.database.connection import get_db
from app.integrations import ntfy
from app.models import Alert, AlertStatus, AuditLog, Job, User, UserRole
from app.schemas.rbac import (
    AdminCreate,
    AdminDetailOut,
    AdminUpdate,
    AuditLogOut,
    PermissionOut,
    PlatformOverviewOut,
    RolePermissionsOut,
    RolePermissionsUpdate,
    RolesMatrixOut,
    UserPermissionsUpdate,
)
from app.schemas.user import UserCreate
from app.services.audit_service import count_denied_24h, list_audit_logs, log_audit
from app.services.rbac_service import (
    ROLE_LABELS,
    effective_permissions,
    list_all_permissions,
    role_permission_codes,
    set_user_permissions,
    update_role_permissions,
    user_permission_overrides,
)
from app.services.user_service import create_user, hash_password

router = APIRouter(
    prefix="/api/super-admin",
    tags=["super-admin"],
    dependencies=[Depends(require_super_admin)],
)


def _admin_detail(db: Session, user: User) -> AdminDetailOut:
    granted, revoked = user_permission_overrides(db, user.id)
    return AdminDetailOut(
        id=user.id,
        username=user.username,
        full_name=user.full_name,
        role=user.role,
        is_active=user.is_active,
        created_at=user.created_at,
        effective_permissions=effective_permissions(db, user),
        granted_overrides=sorted(granted),
        revoked_overrides=sorted(revoked),
    )


@router.get("/overview", response_model=PlatformOverviewOut)
def platform_overview(db: Session = Depends(get_db)) -> PlatformOverviewOut:
    users = list(db.scalars(select(User)))
    db_driver = settings.database_url.split("://", 1)[0]
    return PlatformOverviewOut(
        total_users=len(users),
        super_admins=sum(1 for u in users if u.role == UserRole.SUPER_ADMIN),
        admins=sum(1 for u in users if u.role == UserRole.ADMIN),
        caregivers=sum(1 for u in users if u.role == UserRole.CAREGIVER),
        active_users=sum(1 for u in users if u.is_active),
        inactive_users=sum(1 for u in users if not u.is_active),
        total_jobs=int(db.scalar(select(func.count(Job.id))) or 0),
        total_alerts=int(db.scalar(select(func.count(Alert.id))) or 0),
        open_alerts=int(db.scalar(select(func.count(Alert.id)).where(Alert.status == AlertStatus.OPEN)) or 0),
        audit_events_total=int(db.scalar(select(func.count(AuditLog.id))) or 0),
        denied_attempts_24h=count_denied_24h(db),
        system_config={
            "database_driver": db_driver,
            "headcount_service_url": settings.headcount_url,
            "cry_service_url": settings.cry_url,
            "ntfy_server": settings.ntfy_url,
            "ntfy_configured": ntfy.is_configured(),
            "public_callback_configured": bool(settings.public_base_url),
            "token_expire_minutes": settings.token_expire_minutes,
            "ack_link_hours": settings.ack_link_hours,
            "max_upload_mb": settings.max_upload_mb,
        },
    )


@router.get("/admins", response_model=list[AdminDetailOut])
def list_admins(db: Session = Depends(get_db)) -> list[AdminDetailOut]:
    admins = list(
        db.scalars(
            select(User)
            .where(User.role.in_([UserRole.SUPER_ADMIN, UserRole.ADMIN]))
            .order_by(User.id)
        )
    )
    return [_admin_detail(db, u) for u in admins]


@router.post("/admins", response_model=AdminDetailOut, status_code=201)
def create_admin_account(
    data: AdminCreate,
    request: Request,
    actor: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> AdminDetailOut:
    user = create_user(
        db,
        UserCreate(
            username=data.username,
            full_name=data.full_name,
            password=data.password,
            role=UserRole.ADMIN,
        ),
        actor=actor,
    )
    if data.permissions is not None:
        set_user_permissions(db, user, data.permissions)
    log_audit(
        db, actor=actor, action="admin.create",
        target_resource=f"admin:{user.id} ({user.username})",
        outcome="success",
        details=f"Created admin account with {len(effective_permissions(db, user))} permissions",
        request=request,
    )
    return _admin_detail(db, user)


@router.patch("/admins/{user_id}", response_model=AdminDetailOut)
def update_admin_account(
    user_id: int,
    data: AdminUpdate,
    request: Request,
    actor: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> AdminDetailOut:
    target = db.get(User, user_id)
    if target is None or target.role not in (UserRole.ADMIN, UserRole.SUPER_ADMIN):
        raise HTTPException(404, f"Admin account {user_id} not found")
    if target.id == actor.id and data.is_active is False:
        raise HTTPException(400, "Super Admin cannot deactivate their own account")
    if target.role == UserRole.SUPER_ADMIN and target.id != actor.id:
        raise HTTPException(403, "Another Super Admin account cannot be modified")

    changed = []
    if data.full_name is not None:
        target.full_name = data.full_name.strip()
        changed.append("full_name")
    if data.password is not None:
        target.password_hash = hash_password(data.password)
        changed.append("password_reset")
    if data.is_active is not None:
        target.is_active = data.is_active
        changed.append(f"is_active={data.is_active}")
    db.commit()

    log_audit(
        db, actor=actor, action="admin.update",
        target_resource=f"admin:{target.id} ({target.username})",
        outcome="success", details=f"Updated: {', '.join(changed) or 'none'}",
        request=request,
    )
    return _admin_detail(db, target)


@router.put("/admins/{user_id}/permissions", response_model=AdminDetailOut)
def update_admin_permissions(
    user_id: int,
    data: UserPermissionsUpdate,
    request: Request,
    actor: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> AdminDetailOut:
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(404, f"User {user_id} not found")
    if target.role == UserRole.SUPER_ADMIN:
        raise HTTPException(400, "Super Admin permissions are fixed to full platform access")

    effective, granted, revoked = set_user_permissions(db, target, data.permissions)
    log_audit(
        db, actor=actor, action="admin.permissions_update",
        target_resource=f"user:{target.id} ({target.username})",
        outcome="success",
        details=f"effective={len(effective)}, granted={granted}, revoked={revoked}",
        request=request,
    )
    return _admin_detail(db, target)


@router.get("/roles", response_model=RolesMatrixOut)
def get_roles_matrix(db: Session = Depends(get_db)) -> RolesMatrixOut:
    all_perms = list_all_permissions(db)
    roles = [
        RolePermissionsOut(
            role=role,
            label=ROLE_LABELS[role],
            editable=(role != UserRole.SUPER_ADMIN),
            permissions=sorted(role_permission_codes(db, role)),
        )
        for role in (UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.CAREGIVER)
    ]
    return RolesMatrixOut(
        permissions=[PermissionOut.model_validate(p) for p in all_perms],
        roles=roles,
    )


@router.put("/roles/{role}/permissions", response_model=RolePermissionsOut)
def save_role_permissions(
    role: str,
    data: RolePermissionsUpdate,
    request: Request,
    actor: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> RolePermissionsOut:
    updated = update_role_permissions(db, role, data.permissions)
    log_audit(
        db, actor=actor, action="role.permissions_update",
        target_resource=f"role:{role}", outcome="success",
        details=f"Set {len(updated)} permissions: {', '.join(updated)}",
        request=request,
    )
    return RolePermissionsOut(
        role=role,
        label=ROLE_LABELS[role],
        editable=True,
        permissions=updated,
    )


@router.get("/audit-logs", response_model=list[AuditLogOut])
def read_audit_logs(
    action: str | None = Query(None, max_length=80),
    outcome: str | None = Query(None, pattern="^(success|denied|failed)$"),
    actor: str | None = Query(None, max_length=50),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> list[AuditLog]:
    return list_audit_logs(db, action=action, outcome=outcome, actor=actor, limit=limit)

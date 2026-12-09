import logging
import os

from fastapi import HTTPException
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.database.connection import SessionLocal
from app.models import Permission, RolePermission, User, UserPermission, UserRole

log = logging.getLogger("rbac")

# (code, label, category, description, super_admin_only)
PERMISSION_CATALOG: list[tuple[str, str, str, str, bool]] = [
    ("dashboard.view", "View Overview Dashboard", "Monitoring", "Access the classroom overview dashboard and service health status.", False),
    ("monitoring.upload", "Upload & Run AI Checks", "Monitoring", "Upload video or audio clips for headcount, occupancy, and cry detection.", False),
    ("alerts.view", "View Alert Log", "Response", "View raised safety alerts and notification delivery records.", False),
    ("alerts.acknowledge", "Acknowledge Alerts", "Response", "Mark open safety incidents as acknowledged.", False),
    ("analytics.view", "Reports & Analytics", "Administration", "Access historical analytics charts, response metrics, and CSV/print reports.", False),
    ("settings.manage", "Manage Alert Settings", "Administration", "Modify expected classroom counts, cooldowns, and reminder rules.", False),
    ("caregivers.view", "View Caregiver Directory", "Administration", "View caregiver accounts and operational status.", False),
    ("caregivers.manage", "Manage Caregiver Accounts", "Administration", "Create, edit, activate/deactivate caregivers, and reset caregiver topics.", False),
    # Super Admin Exclusive — CANNOT be assigned to regular Admins or Caregivers
    ("admins.manage", "Manage Administrator Accounts", "Super Admin Exclusive", "Create, edit, deactivate, and manage permissions for administrator accounts.", True),
    ("roles.manage", "Manage Roles & Permissions", "Super Admin Exclusive", "Configure baseline role permissions across the platform.", True),
    ("audit_logs.view", "View Security Audit Logs", "Super Admin Exclusive", "Inspect immutable administrative and security event logs.", True),
    ("system.config", "Platform System Configuration", "Super Admin Exclusive", "View global platform overview, security monitoring, and system configuration.", True),
]

DEFAULT_ROLE_PERMISSIONS: dict[str, set[str]] = {
    UserRole.SUPER_ADMIN: {item[0] for item in PERMISSION_CATALOG},
    UserRole.ADMIN: {
        "dashboard.view",
        "monitoring.upload",
        "alerts.view",
        "alerts.acknowledge",
        "analytics.view",
        "settings.manage",
        "caregivers.view",
        "caregivers.manage",
    },
    UserRole.CAREGIVER: {
        "dashboard.view",
        "monitoring.upload",
        "alerts.view",
        "alerts.acknowledge",
    },
}

ROLE_LABELS = {
    UserRole.SUPER_ADMIN: "Super Administrator",
    UserRole.ADMIN: "Administrator",
    UserRole.CAREGIVER: "Caregiver",
}


def seed_rbac(db: Session) -> None:
    """Idempotently ensure all permissions and baseline role-permissions exist."""
    existing = {p.code: p for p in db.scalars(select(Permission))}
    changed = False
    for code, label, category, description, sa_only in PERMISSION_CATALOG:
        if code not in existing:
            perm = Permission(
                code=code, label=label, category=category,
                description=description, super_admin_only=sa_only,
            )
            db.add(perm)
            db.flush()
            existing[code] = perm
            changed = True
        else:
            perm = existing[code]
            if (perm.label, perm.category, perm.description, perm.super_admin_only) != (
                label, category, description, sa_only
            ):
                perm.label = label
                perm.category = category
                perm.description = description
                perm.super_admin_only = sa_only
                changed = True

    # Seed baseline role permissions only for roles that have no assignments yet
    for role, default_codes in DEFAULT_ROLE_PERMISSIONS.items():
        has_any = db.scalar(select(RolePermission.permission_id).where(RolePermission.role == role).limit(1))
        if has_any is None:
            for code in default_codes:
                db.add(RolePermission(role=role, permission_id=existing[code].id))
            changed = True

    if changed:
        db.commit()


def ensure_rbac_seeded() -> None:
    with SessionLocal() as db:
        seed_rbac(db)


def bootstrap_super_admin_from_env() -> None:
    """Optionally create the first Super Admin from env vars when none exists yet."""
    username = os.getenv("SUPER_ADMIN_USERNAME", "").strip().lower()
    password = os.getenv("SUPER_ADMIN_PASSWORD", "")
    full_name = os.getenv("SUPER_ADMIN_FULL_NAME", "Platform Super Admin").strip() or "Platform Super Admin"
    if not username or not password:
        return
    if len(password) < 8:
        log.warning("Skipping SUPER_ADMIN bootstrap: SUPER_ADMIN_PASSWORD must be at least 8 characters")
        return

    from app.schemas.user import UserCreate
    from app.services.audit_service import log_audit
    from app.services.user_service import create_user, find_by_username

    with SessionLocal() as db:
        has_super_admin = db.scalar(select(User.id).where(User.role == UserRole.SUPER_ADMIN).limit(1))
        if has_super_admin is not None:
            return
        if find_by_username(db, username) is not None:
            log.warning("Skipping SUPER_ADMIN bootstrap: username '%s' already exists", username)
            return
        data = UserCreate(username=username, full_name=full_name, password=password, role=UserRole.SUPER_ADMIN)
        user = create_user(db, data)
        log_audit(
            db,
            actor=user,
            action="system.bootstrap",
            target_resource=f"user:{user.id} ({user.username})",
            outcome="success",
            details="Bootstrapped initial Super Admin account from environment",
        )
        log.info("Bootstrapped initial Super Admin account '%s'", user.username)


def list_all_permissions(db: Session) -> list[Permission]:
    perms = list(db.scalars(select(Permission).order_by(Permission.id)))
    if not perms:
        seed_rbac(db)
        perms = list(db.scalars(select(Permission).order_by(Permission.id)))
    return perms


def role_permission_codes(db: Session, role: str) -> set[str]:
    if role == UserRole.SUPER_ADMIN:
        return {p.code for p in list_all_permissions(db)}
    list_all_permissions(db)
    rows = db.scalars(
        select(Permission.code)
        .join(RolePermission, RolePermission.permission_id == Permission.id)
        .where(RolePermission.role == role, Permission.super_admin_only.is_(False))
    )
    return set(rows)


def user_permission_overrides(db: Session, user_id: int) -> tuple[set[str], set[str]]:
    rows = db.execute(
        select(Permission.code, Permission.super_admin_only, UserPermission.granted)
        .join(UserPermission, UserPermission.permission_id == Permission.id)
        .where(UserPermission.user_id == user_id)
    ).all()
    granted, revoked = set(), set()
    for code, sa_only, is_granted in rows:
        if sa_only:
            continue
        if is_granted:
            granted.add(code)
        else:
            revoked.add(code)
    return granted, revoked


def effective_permissions(db: Session, user: User) -> list[str]:
    all_perms = list_all_permissions(db)
    if user.role == UserRole.SUPER_ADMIN:
        return [p.code for p in all_perms]
    base = role_permission_codes(db, user.role)
    granted, revoked = user_permission_overrides(db, user.id)
    sa_only_codes = {p.code for p in all_perms if p.super_admin_only}
    effective = ((base | granted) - revoked) - sa_only_codes
    order = {p.code: i for i, p in enumerate(all_perms)}
    return sorted(effective, key=lambda c: order.get(c, 999))


def has_permission(db: Session, user: User, code: str) -> bool:
    if not user.is_active:
        return False
    if user.role == UserRole.SUPER_ADMIN:
        return True
    return code in effective_permissions(db, user)


def update_role_permissions(db: Session, role: str, requested_codes: list[str]) -> list[str]:
    if role == UserRole.SUPER_ADMIN:
        raise HTTPException(400, "Super Admin always retains all platform permissions")
    if role not in (UserRole.ADMIN, UserRole.CAREGIVER):
        raise HTTPException(400, f"Unknown role '{role}'")

    all_perms = {p.code: p for p in list_all_permissions(db)}
    valid_ids = []
    for code in set(requested_codes):
        perm = all_perms.get(code)
        if perm is None:
            raise HTTPException(400, f"Unknown permission '{code}'")
        if perm.super_admin_only:
            raise HTTPException(403, f"Permission '{code}' is exclusive to Super Admin")
        valid_ids.append(perm.id)

    db.execute(delete(RolePermission).where(RolePermission.role == role))
    for pid in valid_ids:
        db.add(RolePermission(role=role, permission_id=pid))
    db.commit()
    return sorted(role_permission_codes(db, role))


def set_user_permissions(db: Session, target: User, desired_codes: list[str]) -> tuple[list[str], list[str], list[str]]:
    if target.role == UserRole.SUPER_ADMIN:
        raise HTTPException(400, "Super Admin permissions cannot be restricted")

    all_perms = {p.code: p for p in list_all_permissions(db)}
    desired = set(desired_codes)
    for code in desired:
        perm = all_perms.get(code)
        if perm is None:
            raise HTTPException(400, f"Unknown permission '{code}'")
        if perm.super_admin_only:
            raise HTTPException(403, f"Permission '{code}' is exclusive to Super Admin")

    role_base = role_permission_codes(db, target.role)
    to_grant = desired - role_base
    to_revoke = role_base - desired

    db.execute(delete(UserPermission).where(UserPermission.user_id == target.id))
    for code in to_grant:
        db.add(UserPermission(user_id=target.id, permission_id=all_perms[code].id, granted=True))
    for code in to_revoke:
        db.add(UserPermission(user_id=target.id, permission_id=all_perms[code].id, granted=False))
    db.commit()
    return effective_permissions(db, target), sorted(to_grant), sorted(to_revoke)

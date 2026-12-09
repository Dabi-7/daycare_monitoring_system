from datetime import timedelta

from fastapi import Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database.base import utcnow
from app.models import AuditLog, User


def client_ip(request: Request | None) -> str | None:
    if request is None:
        return None
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    return request.client.host[:64] if request.client else None


def log_audit(
    db: Session,
    *,
    actor: User | None,
    action: str,
    target_resource: str,
    outcome: str = "success",
    details: str | None = None,
    request: Request | None = None,
    actor_username_override: str | None = None,
) -> AuditLog:
    """Append an immutable security/admin audit record. Never store secrets or passwords."""
    entry = AuditLog(
        actor_id=actor.id if actor else None,
        actor_username=actor.username if actor else (actor_username_override or "anonymous"),
        action=action[:80],
        target_resource=target_resource[:140],
        outcome=outcome[:20],
        details=(details[:1000] if details else None),
        ip_address=client_ip(request),
    )
    db.add(entry)
    db.commit()
    return entry


def list_audit_logs(
    db: Session,
    *,
    action: str | None = None,
    outcome: str | None = None,
    actor: str | None = None,
    limit: int = 100,
) -> list[AuditLog]:
    query = select(AuditLog).order_by(AuditLog.id.desc()).limit(limit)
    if action:
        query = query.where(AuditLog.action == action)
    if outcome:
        query = query.where(AuditLog.outcome == outcome)
    if actor:
        query = query.where(AuditLog.actor_username == actor.strip().lower())
    return list(db.scalars(query))


def count_denied_24h(db: Session) -> int:
    since = utcnow() - timedelta(hours=24)
    return int(
        db.scalar(
            select(func.count(AuditLog.id)).where(
                AuditLog.outcome.in_(["denied", "failed"]),
                AuditLog.created_at >= since,
            )
        )
        or 0
    )

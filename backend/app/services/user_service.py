import secrets

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import hash_password, verify_password
from app.models import User, UserRole
from app.schemas.user import UserCreate, UserUpdate


def find_by_username(db: Session, username: str) -> User | None:
    return db.scalar(select(User).where(User.username == username.strip().lower()))


def authenticate(db: Session, username: str, password: str) -> User | None:
    user = find_by_username(db, username)
    if user is None or not user.is_active or not verify_password(password, user.password_hash):
        return None
    return user


def _ensure_can_manage(actor: User | None, target: User) -> None:
    if actor is None:
        return
    if actor.role == UserRole.SUPER_ADMIN:
        if target.role == UserRole.SUPER_ADMIN and target.id != actor.id:
            raise HTTPException(403, "Another Super Admin account cannot be modified here")
        return
    # Regular Admins can strictly manage Caregivers only
    if target.role != UserRole.CAREGIVER:
        raise HTTPException(403, "Only a Super Admin can manage administrator accounts")


def create_user(db: Session, data: UserCreate, actor: User | None = None) -> User:
    if actor is not None:
        if data.role == UserRole.SUPER_ADMIN:
            raise HTTPException(403, "Super Admin accounts cannot be created via this endpoint")
        if actor.role != UserRole.SUPER_ADMIN and data.role != UserRole.CAREGIVER:
            raise HTTPException(403, "Only a Super Admin can create administrator accounts")

    if find_by_username(db, data.username):
        raise HTTPException(409, f"Username '{data.username}' is already taken")

    user = User(
        username=data.username.lower(),
        full_name=data.full_name.strip(),
        password_hash=hash_password(data.password),
        role=data.role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    return user


def update_user(db: Session, user_id: int, data: UserUpdate, actor: User) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(404, f"User {user_id} not found")

    # Never allow self-privilege escalation or self-deactivation/demotion
    if user.id == actor.id:
        if data.is_active is False:
            raise HTTPException(400, "You cannot deactivate your own account")
        if data.role is not None and data.role != actor.role:
            raise HTTPException(403, "You cannot change your own role")

    if user.id != actor.id:
        _ensure_can_manage(actor, user)

    if data.role is not None and data.role != user.role:
        if data.role == UserRole.SUPER_ADMIN:
            raise HTTPException(403, "Cannot assign Super Admin role via API")
        if actor.role != UserRole.SUPER_ADMIN:
            raise HTTPException(403, "Only a Super Admin can change user roles")

    if data.full_name is not None:
        user.full_name = data.full_name.strip()
    if data.password is not None:
        user.password_hash = hash_password(data.password)
    if data.role is not None:
        user.role = data.role
    if data.is_active is not None:
        user.is_active = data.is_active
    db.commit()
    return user


def new_topic(user: User) -> str:
    return f"{settings.ntfy_topic}-u{user.id}-{secrets.token_hex(6)}"


def topic_for(db: Session, user: User) -> str:
    if not user.ntfy_topic:
        user.ntfy_topic = new_topic(user)
        db.commit()
    return user.ntfy_topic


def reset_topic(db: Session, user_id: int, actor: User | None = None) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(404, f"User {user_id} not found")
    if actor is not None and user.id != actor.id:
        _ensure_can_manage(actor, user)
    user.ntfy_topic = new_topic(user)
    db.commit()
    return user


def active_users(db: Session) -> list[User]:
    return list(db.scalars(select(User).where(User.is_active.is_(True)).order_by(User.id)))


def list_users(db: Session, actor: User | None = None) -> list[User]:
    query = select(User).order_by(User.id)
    if actor is not None and actor.role != UserRole.SUPER_ADMIN:
        query = query.where(User.role == UserRole.CAREGIVER)
    return list(db.scalars(query))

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


def create_user(db: Session, data: UserCreate) -> User:
    if find_by_username(db, data.username):
        raise HTTPException(409, f"Username '{data.username}' is already taken")
    user = User(username=data.username.lower(), full_name=data.full_name.strip(),
                password_hash=hash_password(data.password), role=data.role, is_active=True)
    db.add(user)
    db.commit()
    return user


def update_user(db: Session, user_id: int, data: UserUpdate, actor: User) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(404, f"User {user_id} not found")
    if user.id == actor.id and (data.is_active is False or data.role == UserRole.CAREGIVER):
        raise HTTPException(400, "You cannot deactivate or demote your own account")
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


def reset_topic(db: Session, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(404, f"User {user_id} not found")
    user.ntfy_topic = new_topic(user)
    db.commit()
    return user


def active_users(db: Session) -> list[User]:
    return list(db.scalars(select(User).where(User.is_active.is_(True)).order_by(User.id)))


def list_users(db: Session) -> list[User]:
    return list(db.scalars(select(User).order_by(User.id)))

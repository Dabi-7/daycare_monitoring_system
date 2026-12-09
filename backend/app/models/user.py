from datetime import datetime

from sqlalchemy import Boolean, DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base, utcnow


class UserRole:
    SUPER_ADMIN = "super_admin"
    ADMIN = "admin"
    CAREGIVER = "caregiver"

    ALL = (SUPER_ADMIN, ADMIN, CAREGIVER)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(50), unique=True)
    full_name: Mapped[str] = mapped_column(String(100))
    password_hash: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(20), default=UserRole.CAREGIVER)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    ntfy_topic: Mapped[str | None] = mapped_column(String(100), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

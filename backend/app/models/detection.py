from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base, utcnow


class HeadcountResult(Base):
    __tablename__ = "headcount_results"

    id: Mapped[int] = mapped_column(primary_key=True)
    job_id: Mapped[int] = mapped_column(ForeignKey("jobs.id", ondelete="CASCADE"), unique=True)
    children_median: Mapped[int] = mapped_column(Integer)
    children_min: Mapped[int] = mapped_column(Integer)
    children_max: Mapped[int] = mapped_column(Integer)
    children_final: Mapped[int] = mapped_column(Integer)
    duration_sec: Mapped[float] = mapped_column(Float)
    frames_analysed: Mapped[int] = mapped_column(Integer)
    processing_sec: Mapped[float] = mapped_column(Float)
    annotated_video_path: Mapped[str | None] = mapped_column(String(500))
    timeline: Mapped[list] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    job: Mapped["Job"] = relationship(back_populates="headcount_result")


class CryResult(Base):
    __tablename__ = "cry_results"

    id: Mapped[int] = mapped_column(primary_key=True)
    job_id: Mapped[int] = mapped_column(ForeignKey("jobs.id", ondelete="CASCADE"), unique=True)
    cry_detected: Mapped[bool] = mapped_column(Boolean)
    event_count: Mapped[int] = mapped_column(Integer)
    cry_seconds: Mapped[float] = mapped_column(Float)
    max_probability: Mapped[float] = mapped_column(Float)
    duration_sec: Mapped[float] = mapped_column(Float)
    processing_sec: Mapped[float] = mapped_column(Float)
    events: Mapped[list] = mapped_column(JSON)
    timeline: Mapped[list] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    job: Mapped["Job"] = relationship(back_populates="cry_result")


class PersonResult(Base):
    __tablename__ = "person_results"

    id: Mapped[int] = mapped_column(primary_key=True)
    job_id: Mapped[int] = mapped_column(ForeignKey("jobs.id", ondelete="CASCADE"), unique=True)
    persons_median: Mapped[int] = mapped_column(Integer)
    persons_min: Mapped[int] = mapped_column(Integer)
    persons_max: Mapped[int] = mapped_column(Integer)
    persons_final: Mapped[int] = mapped_column(Integer)
    duration_sec: Mapped[float] = mapped_column(Float)
    frames_analysed: Mapped[int] = mapped_column(Integer)
    processing_sec: Mapped[float] = mapped_column(Float)
    annotated_video_path: Mapped[str | None] = mapped_column(String(500))
    timeline: Mapped[list] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    job: Mapped["Job"] = relationship(back_populates="person_result")

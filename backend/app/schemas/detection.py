from datetime import datetime

from pydantic import BaseModel, ConfigDict


class HeadcountResultOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    job_id: int
    children_median: int
    children_min: int
    children_max: int
    children_final: int
    duration_sec: float
    frames_analysed: int
    processing_sec: float
    annotated_video_path: str | None
    timeline: list[dict]
    created_at: datetime


class CryResultOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    job_id: int
    cry_detected: bool
    event_count: int
    cry_seconds: float
    max_probability: float
    duration_sec: float
    processing_sec: float
    events: list[dict]
    timeline: list[dict]
    created_at: datetime


class PersonResultOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    job_id: int
    persons_median: int
    persons_min: int
    persons_max: int
    persons_final: int
    duration_sec: float
    frames_analysed: int
    processing_sec: float
    annotated_video_path: str | None
    timeline: list[dict]
    created_at: datetime

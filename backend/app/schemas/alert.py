from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int | None
    channel: str
    status: str
    error: str | None
    created_at: datetime


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    job_id: int
    alert_type: str
    status: str
    title: str
    message: str
    created_at: datetime
    acknowledged_at: datetime | None
    acknowledged_by: str | None
    reminder_count: int
    notifications: list[NotificationOut]


class AlertSettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    expected_children: int | None
    headcount_alerts: bool
    cry_alerts: bool
    expected_persons: int | None
    person_alerts: bool
    cooldown_minutes: int
    reminder_minutes: int
    max_reminders: int
    updated_at: datetime


class AlertSettingsUpdate(BaseModel):
    expected_children: int | None = Field(None, ge=0, le=500)
    headcount_alerts: bool = True
    cry_alerts: bool = True
    expected_persons: int | None = Field(None, ge=0, le=500)
    person_alerts: bool = True
    cooldown_minutes: int = Field(5, ge=0, le=1440)
    reminder_minutes: int = Field(5, ge=0, le=1440)
    max_reminders: int = Field(3, ge=0, le=20)

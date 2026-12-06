from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    job_id: int
    alert_type: str
    status: str
    message: str
    created_at: datetime
    acknowledged_at: datetime | None

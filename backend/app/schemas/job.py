from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.schemas.detection import CryResultOut, HeadcountResultOut, PersonResultOut
from app.schemas.media import MediaOut


class JobOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    job_type: str
    status: str
    error: str | None
    created_at: datetime
    started_at: datetime | None
    finished_at: datetime | None
    media: MediaOut


class JobDetail(JobOut):
    headcount_result: HeadcountResultOut | None
    cry_result: CryResultOut | None
    person_result: PersonResultOut | None

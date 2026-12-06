from pydantic import BaseModel, Field


class AudioRequest(BaseModel):
    audio_path: str = Field(..., description="Path relative to the media folder, e.g. 'uploads/clip.wav'.")


class AudioInfo(BaseModel):
    path: str
    duration_sec: float
    windows_analysed: int


class CrySummary(BaseModel):
    cry_detected: bool
    event_count: int
    cry_seconds: float
    max_probability: float


class CryEvent(BaseModel):
    start_sec: float
    end_sec: float
    max_probability: float


class TimelineWindow(BaseModel):
    start_sec: float
    end_sec: float
    probability: float
    is_cry: bool


class ModelInfo(BaseModel):
    name: str
    threshold: float
    need: int
    smooth_win: int
    sample_rate: int
    win_sec: float
    hop_sec: float


class AudioResult(BaseModel):
    audio: AudioInfo
    summary: CrySummary
    events: list[CryEvent]
    timeline: list[TimelineWindow]
    processing_sec: float
    model: ModelInfo


class Health(BaseModel):
    status: str
    model_loaded: bool
    device: str
    media_root: str

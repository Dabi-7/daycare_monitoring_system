"""Request and response models of the headcount API."""
from pydantic import BaseModel, Field


class VideoRequest(BaseModel):
    video_path: str = Field(..., description="Path of the video, relative to the shared media folder "
                                             "(e.g. 'uploads/demo.mp4').")
    skip_frames: int | None = Field(None, ge=0, le=1000,
                                    description="Frames skipped after each analysed frame (default 10).")
    max_seconds: float | None = Field(None, gt=0, description="Only analyse the first N seconds.")
    save_annotated: bool = Field(False, description="Also write a video with the child boxes drawn.")


class TimelinePoint(BaseModel):
    time_sec: float
    raw_detections: int = Field(..., description="Children detected in this frame, before smoothing.")
    smoothed: float
    children: int = Field(..., description="Reported count: smoothed and calibrated.")


class CountSummary(BaseModel):
    children_median: int
    children_min: int
    children_max: int
    children_final: int = Field(..., description="Reported count at the end of the video.")


class VideoInfo(BaseModel):
    path: str
    fps: float
    frame_count: int
    duration_sec: float
    frames_analysed: int
    skip_frames: int


class ModelInfo(BaseModel):
    name: str
    child_conf: float
    calib_a: float
    calib_b: float
    window_samples: int
    window_percentile: float


class VideoResult(BaseModel):
    video: VideoInfo
    summary: CountSummary
    timeline: list[TimelinePoint]
    annotated_video_path: str | None = Field(None, description="Relative to the media folder.")
    processing_sec: float
    model: ModelInfo


class Box(BaseModel):
    x0: float
    y0: float
    x1: float
    y1: float
    confidence: float


class ImageResult(BaseModel):
    raw_detections: int
    children: int = Field(..., description="Calibrated count (single image, so no smoothing).")
    boxes: list[Box]
    model: ModelInfo


class PersonTimelinePoint(BaseModel):
    time_sec: float
    raw_detections: int
    smoothed: float
    persons: int


class PersonSummary(BaseModel):
    persons_median: int
    persons_min: int
    persons_max: int
    persons_final: int


class PersonModelInfo(BaseModel):
    name: str
    person_conf: float
    imgsz: int
    window_samples: int
    window_percentile: float


class PersonVideoResult(BaseModel):
    video: VideoInfo
    summary: PersonSummary
    timeline: list[PersonTimelinePoint]
    annotated_video_path: str | None = None
    processing_sec: float
    model: PersonModelInfo


class PersonImageResult(BaseModel):
    persons: int
    boxes: list[Box]
    model: PersonModelInfo


class Health(BaseModel):
    status: str
    model_loaded: bool
    person_model_loaded: bool
    device: str
    media_root: str

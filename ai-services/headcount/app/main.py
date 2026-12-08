"""Headcount AI service: counts children in a video or an image with YOLO26m.

Run locally (from ai-services/headcount):
    uvicorn app.main:app --host 0.0.0.0 --port 8001
API docs: http://localhost:8001/docs
"""
import logging
import time
import uuid
from contextlib import asynccontextmanager
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool   # runs blocking inference off the event loop

from .config import Settings, load_settings
from .counting import calibrate
from .model import HeadcountModel, PersonModel
from .person_processor import process_person_video
from .schemas import (Box, Health, ImageResult, ModelInfo, PersonImageResult, PersonModelInfo,
                      PersonVideoResult, VideoRequest, VideoResult)
from .video_processor import VideoReadError, process_video

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("headcount")

VIDEO_EXT = {".mp4", ".avi", ".mov", ".mkv", ".m4v", ".webm"}
IMAGE_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}
CHUNK = 1024 * 1024

state: dict = {}


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = load_settings()
    settings.media_root.mkdir(parents=True, exist_ok=True)
    log.info("Loading model %s", settings.model_path)
    state["settings"] = settings
    state["model"] = HeadcountModel(settings)
    log.info("Model ready on device %s; media root %s", state["model"].device, settings.media_root)
    log.info("Loading person model %s", settings.person_model_path)
    state["person_model"] = PersonModel(settings)
    log.info("Person model ready")
    yield
    state.clear()


app = FastAPI(title="WatchNest Headcount Service", version="1.0.0", lifespan=lifespan)


# ---- helpers -----------------------------------------------------------------
def _ready() -> tuple[Settings, HeadcountModel]:
    if "model" not in state:
        raise HTTPException(503, "Model is not loaded yet")
    return state["settings"], state["model"]


def _person_ready() -> tuple[Settings, PersonModel]:
    if "person_model" not in state:
        raise HTTPException(503, "Person model is not loaded yet")
    return state["settings"], state["person_model"]


def _person_model_info(s: Settings) -> PersonModelInfo:
    return PersonModelInfo(name=s.person_model_path.name, person_conf=s.person_conf,
                           imgsz=s.person_imgsz, window_samples=s.window_samples,
                           window_percentile=s.window_percentile)


def _model_info(s: Settings) -> ModelInfo:
    return ModelInfo(name=s.model_path.name, child_conf=s.child_conf, calib_a=s.calib_a,
                     calib_b=s.calib_b, window_samples=s.window_samples,
                     window_percentile=s.window_percentile)


def _resolve_media_path(s: Settings, relative: str) -> Path:
    """Map a path from the request to a file inside the media folder; refuse anything outside it."""
    path = (s.media_root / relative).resolve()
    if not path.is_relative_to(s.media_root):
        raise HTTPException(400, "video_path must be inside the media folder")
    if not path.is_file():
        raise HTTPException(404, f"Video not found: {relative}")
    if path.suffix.lower() not in VIDEO_EXT:
        raise HTTPException(400, f"Unsupported video type {path.suffix}; allowed: {sorted(VIDEO_EXT)}")
    return path


async def _save_upload(s: Settings, upload: UploadFile, allowed: set[str], folder: str) -> Path:
    suffix = Path(upload.filename or "").suffix.lower()
    if suffix not in allowed:
        raise HTTPException(400, f"Unsupported file type '{suffix}'; allowed: {sorted(allowed)}")
    dest = s.media_root / "uploads" / folder / f"{uuid.uuid4().hex}{suffix}"
    dest.parent.mkdir(parents=True, exist_ok=True)
    limit, size = s.max_upload_mb * CHUNK, 0
    try:
        with dest.open("wb") as out:
            while chunk := await upload.read(CHUNK):
                size += len(chunk)
                if size > limit:
                    raise HTTPException(413, f"File is larger than {s.max_upload_mb} MB")
                out.write(chunk)
    except BaseException:
        dest.unlink(missing_ok=True)
        raise
    return dest


def _run_video(s: Settings, model: HeadcountModel, video: Path, skip_frames: int | None,
               max_seconds: float | None, save_annotated: bool) -> VideoResult:
    annotated = (s.results_dir / f"{video.stem}_{uuid.uuid4().hex[:8]}_annotated.mp4"
                 if save_annotated else None)
    started = time.perf_counter()
    try:
        out = process_video(model, s, video, s.skip_frames if skip_frames is None else skip_frames,
                            max_seconds, annotated)
    except VideoReadError as exc:
        raise HTTPException(422, str(exc)) from exc
    elapsed = round(time.perf_counter() - started, 2)
    log.info("Processed %s: %d frames in %.1fs, median children %d", video.name,
             out["video"]["frames_analysed"], elapsed, out["summary"]["children_median"])
    return VideoResult(
        video={"path": str(video.relative_to(s.media_root)), **out["video"]},
        summary=out["summary"], timeline=out["timeline"],
        annotated_video_path=str(annotated.relative_to(s.media_root)) if annotated else None,
        processing_sec=elapsed, model=_model_info(s),
    )


def _run_person_video(s: Settings, model: PersonModel, video: Path, skip_frames: int | None,
                      max_seconds: float | None, save_annotated: bool) -> PersonVideoResult:
    annotated = (s.results_dir / f"{video.stem}_{uuid.uuid4().hex[:8]}_persons.mp4"
                 if save_annotated else None)
    started = time.perf_counter()
    try:
        out = process_person_video(model, s, video,
                                   s.skip_frames if skip_frames is None else skip_frames,
                                   max_seconds, annotated)
    except VideoReadError as exc:
        raise HTTPException(422, str(exc)) from exc
    elapsed = round(time.perf_counter() - started, 2)
    log.info("Person count %s: %d frames in %.1fs, median persons %d", video.name,
             out["video"]["frames_analysed"], elapsed, out["summary"]["persons_median"])
    return PersonVideoResult(
        video={"path": str(video.relative_to(s.media_root)), **out["video"]},
        summary=out["summary"], timeline=out["timeline"],
        annotated_video_path=str(annotated.relative_to(s.media_root)) if annotated else None,
        processing_sec=elapsed, model=_person_model_info(s),
    )


def _read_image(s: Settings, data: bytes) -> np.ndarray:
    if len(data) > s.max_upload_mb * CHUNK:
        raise HTTPException(413, f"File is larger than {s.max_upload_mb} MB")
    frame = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if frame is None:
        raise HTTPException(422, "Could not decode the image")
    return frame


# ---- endpoints ---------------------------------------------------------------
@app.get("/health", response_model=Health)
def health() -> Health:
    loaded = "model" in state
    person_loaded = "person_model" in state
    return Health(status="ok" if loaded and person_loaded else "loading", model_loaded=loaded,
                  person_model_loaded=person_loaded,
                  device=str(state["model"].device) if loaded else "n/a",
                  media_root=str(state["settings"].media_root) if loaded else "n/a")


@app.post("/v1/headcount/video", response_model=VideoResult)
def count_video(req: VideoRequest) -> VideoResult:
    """Count children in a video that is already in the shared media folder (used by the backend)."""
    s, model = _ready()
    video = _resolve_media_path(s, req.video_path)
    return _run_video(s, model, video, req.skip_frames, req.max_seconds, req.save_annotated)


@app.post("/v1/headcount/video/upload", response_model=VideoResult)
async def count_uploaded_video(
    file: UploadFile = File(...),
    skip_frames: int | None = Form(None, ge=0, le=1000),
    max_seconds: float | None = Form(None, gt=0),
    save_annotated: bool = Form(False),
) -> VideoResult:
    """Upload a video and count children in it (handy for testing from /docs)."""
    s, model = _ready()
    video = await _save_upload(s, file, VIDEO_EXT, "headcount")
    return await run_in_threadpool(_run_video, s, model, video, skip_frames,
                                   max_seconds, save_annotated)


@app.post("/v1/headcount/image", response_model=ImageResult)
async def count_image(file: UploadFile = File(...)) -> ImageResult:
    """Count children in one image (calibrated, no smoothing)."""
    s, model = _ready()
    if Path(file.filename or "").suffix.lower() not in IMAGE_EXT:
        raise HTTPException(400, f"Unsupported image type; allowed: {sorted(IMAGE_EXT)}")
    data = await file.read(s.max_upload_mb * CHUNK + 1)
    if len(data) > s.max_upload_mb * CHUNK:
        raise HTTPException(413, f"File is larger than {s.max_upload_mb} MB")
    frame = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if frame is None:
        raise HTTPException(422, "Could not decode the image")
    det = await run_in_threadpool(model.detect_children, frame)
    boxes = [Box(x0=float(b[0]), y0=float(b[1]), x1=float(b[2]), y1=float(b[3]), confidence=float(c))
             for b, c in zip(det.boxes, det.scores)]
    return ImageResult(raw_detections=len(boxes), children=calibrate(len(boxes), s.calib_a, s.calib_b),
                       boxes=boxes, model=_model_info(s))


@app.post("/v1/persons/video", response_model=PersonVideoResult)
def count_persons_video(req: VideoRequest) -> PersonVideoResult:
    s, model = _person_ready()
    video = _resolve_media_path(s, req.video_path)
    return _run_person_video(s, model, video, req.skip_frames, req.max_seconds, req.save_annotated)


@app.post("/v1/persons/video/upload", response_model=PersonVideoResult)
async def count_persons_uploaded_video(
    file: UploadFile = File(...),
    skip_frames: int | None = Form(None, ge=0, le=1000),
    max_seconds: float | None = Form(None, gt=0),
    save_annotated: bool = Form(False),
) -> PersonVideoResult:
    s, model = _person_ready()
    video = await _save_upload(s, file, VIDEO_EXT, "persons")
    return await run_in_threadpool(_run_person_video, s, model, video, skip_frames,
                                   max_seconds, save_annotated)


@app.post("/v1/persons/image", response_model=PersonImageResult)
async def count_persons_image(file: UploadFile = File(...)) -> PersonImageResult:
    s, model = _person_ready()
    if Path(file.filename or "").suffix.lower() not in IMAGE_EXT:
        raise HTTPException(400, f"Unsupported image type; allowed: {sorted(IMAGE_EXT)}")
    frame = _read_image(s, await file.read(s.max_upload_mb * CHUNK + 1))
    det = await run_in_threadpool(model.detect_persons, frame)
    boxes = [Box(x0=float(b[0]), y0=float(b[1]), x1=float(b[2]), y1=float(b[3]), confidence=float(c))
             for b, c in zip(det.boxes, det.scores)]
    return PersonImageResult(persons=len(boxes), boxes=boxes, model=_person_model_info(s))

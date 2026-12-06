import logging
import time
import uuid
from contextlib import asynccontextmanager
from dataclasses import asdict
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool

from .audio_preprocessing import AudioReadError
from .audio_processor import process_audio
from .config import Settings, load_settings
from .model import CryModel
from .schemas import AudioRequest, AudioResult, Health, ModelInfo

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("cry-detection")

AUDIO_EXT = {".wav", ".mp3", ".m4a", ".flac", ".ogg", ".aac", ".mp4", ".mov", ".mkv", ".webm"}
CHUNK = 1024 * 1024

state: dict = {}


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = load_settings()
    settings.media_root.mkdir(parents=True, exist_ok=True)
    log.info("Loading model %s", settings.model_path)
    state["settings"] = settings
    state["model"] = CryModel(settings.model_path, settings.device)
    log.info("Model ready on %s; media root %s", state["model"].device, settings.media_root)
    yield
    state.clear()


app = FastAPI(title="WatchNest Cry Detection Service", version="1.0.0", lifespan=lifespan)


def ready() -> tuple[Settings, CryModel]:
    if "model" not in state:
        raise HTTPException(503, "Model is not loaded yet")
    return state["settings"], state["model"]


def resolve_media_path(settings: Settings, relative: str) -> Path:
    path = (settings.media_root / relative).resolve()
    if not path.is_relative_to(settings.media_root):
        raise HTTPException(400, "audio_path must be inside the media folder")
    if not path.is_file():
        raise HTTPException(404, f"Audio not found: {relative}")
    if path.suffix.lower() not in AUDIO_EXT:
        raise HTTPException(400, f"Unsupported file type {path.suffix}; allowed: {sorted(AUDIO_EXT)}")
    return path


async def save_upload(settings: Settings, upload: UploadFile) -> Path:
    suffix = Path(upload.filename or "").suffix.lower()
    if suffix not in AUDIO_EXT:
        raise HTTPException(400, f"Unsupported file type '{suffix}'; allowed: {sorted(AUDIO_EXT)}")
    dest = settings.media_root / "uploads" / "cry" / f"{uuid.uuid4().hex}{suffix}"
    dest.parent.mkdir(parents=True, exist_ok=True)
    limit, size = settings.max_upload_mb * CHUNK, 0
    try:
        with dest.open("wb") as out:
            while chunk := await upload.read(CHUNK):
                size += len(chunk)
                if size > limit:
                    raise HTTPException(413, f"File is larger than {settings.max_upload_mb} MB")
                out.write(chunk)
    except BaseException:
        dest.unlink(missing_ok=True)
        raise
    return dest


def run(settings: Settings, model: CryModel, path: Path) -> AudioResult:
    started = time.perf_counter()
    try:
        out = process_audio(model, path)
    except AudioReadError as exc:
        raise HTTPException(422, str(exc)) from exc
    elapsed = round(time.perf_counter() - started, 2)
    log.info("Processed %s: %d windows in %.1fs, cry detected: %s", path.name,
             out["audio"]["windows_analysed"], elapsed, out["summary"]["cry_detected"])
    cfg = asdict(model.config)
    return AudioResult(
        audio={"path": str(path.relative_to(settings.media_root)), **out["audio"]},
        summary=out["summary"],
        events=out["events"],
        timeline=out["timeline"],
        processing_sec=elapsed,
        model=ModelInfo(name=settings.model_path.name, **cfg),
    )


@app.get("/health", response_model=Health)
def health() -> Health:
    loaded = "model" in state
    return Health(
        status="ok" if loaded else "loading",
        model_loaded=loaded,
        device=str(state["model"].device) if loaded else "n/a",
        media_root=str(state["settings"].media_root) if loaded else "n/a",
    )


@app.post("/v1/cry/audio", response_model=AudioResult)
def detect_cry(req: AudioRequest) -> AudioResult:
    settings, model = ready()
    return run(settings, model, resolve_media_path(settings, req.audio_path))


@app.post("/v1/cry/audio/upload", response_model=AudioResult)
async def detect_cry_upload(file: UploadFile = File(...)) -> AudioResult:
    settings, model = ready()
    path = await save_upload(settings, file)
    try:
        return await run_in_threadpool(run, settings, model, path)
    except HTTPException:
        path.unlink(missing_ok=True)
        raise

"""Service settings. Every value can be overridden with an environment variable."""
import json
import os
import zipfile
from dataclasses import dataclass
from pathlib import Path

SERVICE_DIR = Path(__file__).resolve().parent.parent          # ai-services/headcount
WEIGHTS_DIR = Path(os.getenv("WEIGHTS_DIR", SERVICE_DIR / "weights"))
MODEL_FILE = "headcount_child_best.pt"
CONFIG_FILE = "headcount_child_config.json"
PERSON_MODEL_FILE = "yolo11s.pt"


def _env_float(name: str, default: float) -> float:
    value = os.getenv(name)
    return float(value) if value else default


def _find_or_extract(name: str) -> Path:
    """Find a file under WEIGHTS_DIR. If it is missing, extract it from a zip in WEIGHTS_DIR."""
    found = sorted(WEIGHTS_DIR.rglob(name))
    if found:
        return found[0]
    for archive in sorted(WEIGHTS_DIR.glob("*.zip")):
        with zipfile.ZipFile(archive) as zf:
            members = [m for m in zf.namelist() if Path(m).name == name]
            if members:
                target = WEIGHTS_DIR / archive.stem
                zf.extract(members[0], target)
                return target / members[0]
    raise FileNotFoundError(f"{name} not found in {WEIGHTS_DIR} (or in a zip there)")


@dataclass(frozen=True)
class Settings:
    model_path: Path
    imgsz: int
    stretch_to_square: bool
    child_class_id: int
    child_conf: float
    calib_a: float
    calib_b: float
    skip_frames: int
    window_samples: int
    window_percentile: float
    media_root: Path
    results_dir: Path
    device: str
    max_upload_mb: int
    person_model_path: Path
    person_conf: float
    person_imgsz: int


def load_settings() -> Settings:
    model_path = Path(os.getenv("MODEL_PATH") or _find_or_extract(MODEL_FILE))
    cfg_path = Path(os.getenv("MODEL_CONFIG_PATH") or _find_or_extract(CONFIG_FILE))
    cfg = json.loads(cfg_path.read_text())

    # Default media folder: WatchNest/media when run from the repo; set MEDIA_ROOT in Docker.
    media_root = Path(os.getenv("MEDIA_ROOT", SERVICE_DIR.parent.parent / "media")).resolve()

    return Settings(
        model_path=model_path,
        imgsz=int(cfg["imgsz"]),
        stretch_to_square=bool(cfg.get("stretch_to_square", True)),
        child_class_id=list(cfg["class_names"]).index("child"),
        child_conf=_env_float("CHILD_CONF", cfg["child_conf"]),
        calib_a=float(cfg["calib_a"]),
        calib_b=float(cfg["calib_b"]),
        skip_frames=int(os.getenv("SKIP_FRAMES", "10")),   # process 1 frame, then skip this many
        window_samples=int(os.getenv("WINDOW_SAMPLES", cfg.get("window_samples", 10))),
        window_percentile=_env_float("WINDOW_PERCENTILE", cfg.get("window_percentile", 50)),
        media_root=media_root,
        results_dir=media_root / "results" / "headcount",
        device=os.getenv("DEVICE", "auto"),          # "auto", "cpu", or a GPU index like "0"
        max_upload_mb=int(os.getenv("MAX_UPLOAD_MB", "500")),
        person_model_path=Path(os.getenv("PERSON_MODEL_PATH", WEIGHTS_DIR / PERSON_MODEL_FILE)),
        person_conf=_env_float("PERSON_CONF", 0.35),
        person_imgsz=int(os.getenv("PERSON_IMGSZ", "640")),
    )

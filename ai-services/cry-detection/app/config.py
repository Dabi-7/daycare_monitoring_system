import os
import zipfile
from dataclasses import dataclass
from pathlib import Path

SERVICE_DIR = Path(__file__).resolve().parent.parent
WEIGHTS_DIR = Path(os.getenv("WEIGHTS_DIR", SERVICE_DIR / "weights"))
MODEL_FILE = "cry_model.pt"


def find_model() -> Path:
    found = sorted(WEIGHTS_DIR.rglob(MODEL_FILE))
    if found:
        return found[0]
    for archive in sorted(WEIGHTS_DIR.glob("*.zip")):
        with zipfile.ZipFile(archive) as zf:
            if MODEL_FILE in zf.namelist():
                target = WEIGHTS_DIR / archive.stem
                zf.extract(MODEL_FILE, target)
                return target / MODEL_FILE
    raise FileNotFoundError(f"{MODEL_FILE} not found in {WEIGHTS_DIR}")


@dataclass(frozen=True)
class Settings:
    model_path: Path
    media_root: Path
    device: str
    max_upload_mb: int


def load_settings() -> Settings:
    return Settings(
        model_path=Path(os.getenv("MODEL_PATH") or find_model()),
        media_root=Path(os.getenv("MEDIA_ROOT", SERVICE_DIR.parent.parent / "media")).resolve(),
        device=os.getenv("DEVICE", "auto"),
        max_upload_mb=int(os.getenv("MAX_UPLOAD_MB", "200")),
    )

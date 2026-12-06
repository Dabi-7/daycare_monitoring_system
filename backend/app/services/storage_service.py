import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile

from app.core.config import settings

VIDEO_EXT = {".mp4", ".avi", ".mov", ".mkv", ".m4v", ".webm"}
AUDIO_EXT = {".wav", ".mp3", ".m4a", ".flac", ".ogg", ".aac"}
ALLOWED = {"video": VIDEO_EXT, "audio": AUDIO_EXT | VIDEO_EXT}
CHUNK = 1024 * 1024


async def save_upload(upload: UploadFile, kind: str) -> tuple[str, int]:
    suffix = Path(upload.filename or "").suffix.lower()
    if suffix not in ALLOWED[kind]:
        raise HTTPException(400, f"Unsupported {kind} type '{suffix}'; allowed: {sorted(ALLOWED[kind])}")

    relative = Path("uploads") / kind / f"{uuid.uuid4().hex}{suffix}"
    dest = settings.media_root / relative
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
    if size == 0:
        dest.unlink(missing_ok=True)
        raise HTTPException(400, "Uploaded file is empty")
    return relative.as_posix(), size

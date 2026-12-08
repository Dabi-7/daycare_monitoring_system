import logging
import os
import secrets
from dataclasses import dataclass
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]


def load_env_file(path: Path) -> None:
    if not path.is_file():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


load_env_file(BACKEND_DIR / ".env")


@dataclass(frozen=True)
class Settings:
    database_url: str
    media_root: Path
    headcount_url: str
    cry_url: str
    ai_timeout_sec: float
    max_upload_mb: int
    ntfy_url: str
    ntfy_topic: str
    ntfy_token: str
    public_base_url: str
    jwt_secret: str
    token_expire_minutes: int
    ack_link_hours: int


def jwt_secret() -> str:
    value = os.getenv("JWT_SECRET", "")
    if value:
        return value
    logging.getLogger("config").warning(
        "JWT_SECRET is not set; using a temporary one, so logins end when the backend restarts")
    return secrets.token_urlsafe(48)


def load_settings() -> Settings:
    return Settings(
        database_url=os.getenv(
            "DATABASE_URL", "postgresql+psycopg://watchnest:watchnest@localhost:5432/watchnest"
        ),
        media_root=Path(os.getenv("MEDIA_ROOT", BACKEND_DIR.parent / "media")).resolve(),
        headcount_url=os.getenv("HEADCOUNT_URL", "http://localhost:8001").rstrip("/"),
        cry_url=os.getenv("CRY_URL", "http://localhost:8002").rstrip("/"),
        ai_timeout_sec=float(os.getenv("AI_TIMEOUT_SEC", "1800")),
        max_upload_mb=int(os.getenv("MAX_UPLOAD_MB", "500")),
        ntfy_url=os.getenv("NTFY_URL", "https://ntfy.sh").rstrip("/"),
        ntfy_topic=os.getenv("NTFY_TOPIC", "").strip("/"),
        ntfy_token=os.getenv("NTFY_TOKEN", ""),
        public_base_url=os.getenv("PUBLIC_BASE_URL", "").rstrip("/"),
        jwt_secret=jwt_secret(),
        token_expire_minutes=int(os.getenv("TOKEN_EXPIRE_MINUTES", "720")),
        ack_link_hours=int(os.getenv("ACK_LINK_HOURS", "48")),
    )


settings = load_settings()

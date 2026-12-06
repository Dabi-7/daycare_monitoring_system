from app.core.config import settings
from app.services.ai_client import post_json


def detect_cry(audio_path: str) -> dict:
    return post_json(f"{settings.cry_url}/v1/cry/audio", {"audio_path": audio_path})

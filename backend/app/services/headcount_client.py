from app.core.config import settings
from app.services.ai_client import post_json


def count_children(video_path: str) -> dict:
    return post_json(f"{settings.headcount_url}/v1/headcount/video", {"video_path": video_path})

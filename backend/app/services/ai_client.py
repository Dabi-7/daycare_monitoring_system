import httpx

from app.core.config import settings


class AIServiceError(Exception):
    pass


def post_json(url: str, payload: dict) -> dict:
    try:
        response = httpx.post(url, json=payload, timeout=settings.ai_timeout_sec)
    except httpx.HTTPError as exc:
        raise AIServiceError(f"Could not reach {url}: {exc}") from exc
    if response.status_code != 200:
        try:
            detail = response.json().get("detail", response.text)
        except ValueError:
            detail = response.text
        raise AIServiceError(f"{url} returned {response.status_code}: {detail}")
    return response.json()


def is_healthy(base_url: str, flag: str = "model_loaded") -> bool:
    try:
        response = httpx.get(f"{base_url}/health", timeout=3)
        return response.status_code == 200 and response.json().get(flag, False)
    except (httpx.HTTPError, ValueError):
        return False

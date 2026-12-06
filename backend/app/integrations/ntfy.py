import time

import httpx

from app.core.config import settings


ATTEMPTS = 3
RETRY_DELAY_SEC = 2


class NtfyError(Exception):
    pass


def is_configured() -> bool:
    return bool(settings.ntfy_topic)


def send(title: str, message: str, priority: str = "default", tags: tuple[str, ...] = ()) -> None:
    headers = {"Title": title, "Priority": priority}
    if tags:
        headers["Tags"] = ",".join(tags)
    if settings.ntfy_token:
        headers["Authorization"] = f"Bearer {settings.ntfy_token}"
    url = f"{settings.ntfy_url}/{settings.ntfy_topic}"
    for attempt in range(1, ATTEMPTS + 1):
        try:
            response = httpx.post(url, content=message.encode(), headers=headers, timeout=10)
        except httpx.HTTPError as exc:
            if attempt == ATTEMPTS:
                raise NtfyError(f"Could not reach ntfy at {settings.ntfy_url} "
                                f"after {ATTEMPTS} attempts: {exc}") from exc
            time.sleep(RETRY_DELAY_SEC)
            continue
        if response.status_code == 200:
            return
        if response.status_code < 500 or attempt == ATTEMPTS:
            raise NtfyError(f"ntfy returned {response.status_code}: {response.text[:300]}")
        time.sleep(RETRY_DELAY_SEC)

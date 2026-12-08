import json
import time

import httpx

from app.core.config import settings

ATTEMPTS = 3
RETRY_DELAY_SEC = 2
PRIORITY = {"min": 1, "low": 2, "default": 3, "high": 4, "urgent": 5}


class NtfyError(Exception):
    pass


def is_configured() -> bool:
    return bool(settings.ntfy_topic)


def http_action(label: str, url: str, body: dict, headers: dict | None = None) -> dict:
    return {
        "action": "http",
        "label": label,
        "url": url,
        "method": "POST",
        "headers": {"Content-Type": "application/json", **(headers or {})},
        "body": json.dumps(body),
        "clear": True,
    }


def send(topic: str, title: str, message: str, priority: str = "default",
         tags: tuple[str, ...] = (), actions: tuple[dict, ...] = (),
         sequence_id: str | None = None) -> None:
    payload = {
        "topic": topic,
        "title": title,
        "message": message,
        "priority": PRIORITY[priority],
        "tags": list(tags),
        "actions": list(actions),
    }
    if sequence_id:
        payload["sequence_id"] = sequence_id
    headers = {"Authorization": f"Bearer {settings.ntfy_token}"} if settings.ntfy_token else {}
    for attempt in range(1, ATTEMPTS + 1):
        try:
            response = httpx.post(settings.ntfy_url, json=payload, headers=headers, timeout=10)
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

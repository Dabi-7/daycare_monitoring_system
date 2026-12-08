from urllib.parse import urlsplit

from fastapi import APIRouter

from app.core.config import settings
from app.schemas.user import SubscriptionOut

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("/subscription", response_model=SubscriptionOut)
def subscription() -> SubscriptionOut:
    topic = settings.ntfy_topic or None
    host = urlsplit(settings.ntfy_url).netloc
    return SubscriptionOut(
        configured=topic is not None,
        server=settings.ntfy_url,
        topic=topic,
        web_url=f"{settings.ntfy_url}/{topic}" if topic else None,
        app_url=f"ntfy://{host}/{topic}" if topic else None,
    )

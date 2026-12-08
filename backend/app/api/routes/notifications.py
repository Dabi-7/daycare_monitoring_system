from urllib.parse import urlsplit

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.database.connection import get_db
from app.integrations import ntfy
from app.models import User
from app.schemas.user import SubscriptionOut
from app.services.user_service import topic_for

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("/subscription", response_model=SubscriptionOut)
def subscription(user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)) -> SubscriptionOut:
    if not ntfy.is_configured():
        return SubscriptionOut(configured=False, server=settings.ntfy_url, topic=None,
                               web_url=None, app_url=None)
    topic = topic_for(db, user)
    host = urlsplit(settings.ntfy_url).netloc
    return SubscriptionOut(configured=True, server=settings.ntfy_url, topic=topic,
                           web_url=f"{settings.ntfy_url}/{topic}", app_url=f"ntfy://{host}/{topic}")

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.security import create_token
from app.database.connection import get_db
from app.models import User
from app.schemas.user import LoginRequest, TokenOut, UserOut
from app.services.user_service import authenticate

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=TokenOut)
def login(data: LoginRequest, db: Session = Depends(get_db)) -> TokenOut:
    user = authenticate(db, data.username, data.password)
    if user is None:
        raise HTTPException(401, "Invalid username or password")
    token = create_token(str(user.id), "user", settings.token_expire_minutes)
    return TokenOut(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> User:
    return user

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.database.connection import get_db
from app.models import User
from app.schemas.user import UserCreate, UserOut, UserUpdate
from app.services.user_service import create_user, list_users, reset_topic, update_user

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("", response_model=list[UserOut])
def get_users(db: Session = Depends(get_db), _: User = Depends(require_admin)) -> list[User]:
    return list_users(db)


@router.post("", response_model=UserOut, status_code=201)
def add_user(data: UserCreate, db: Session = Depends(get_db),
             _: User = Depends(require_admin)) -> User:
    return create_user(db, data)


@router.patch("/{user_id}", response_model=UserOut)
def edit_user(user_id: int, data: UserUpdate, db: Session = Depends(get_db),
              admin: User = Depends(require_admin)) -> User:
    return update_user(db, user_id, data, admin)


@router.post("/{user_id}/reset-topic", response_model=UserOut)
def new_user_topic(user_id: int, db: Session = Depends(get_db),
                   _: User = Depends(require_admin)) -> User:
    return reset_topic(db, user_id)

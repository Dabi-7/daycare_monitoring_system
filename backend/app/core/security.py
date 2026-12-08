from datetime import timedelta

import bcrypt
import jwt

from app.core.config import settings
from app.database.base import utcnow

ALGORITHM = "HS256"


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode()[:72], bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.checkpw(password.encode()[:72], password_hash.encode())


def create_token(subject: str, scope: str, minutes: int, **claims: str | int) -> str:
    now = utcnow()
    payload = {"sub": subject, "scope": scope, "iat": now, "exp": now + timedelta(minutes=minutes),
               **claims}
    return jwt.encode(payload, settings.jwt_secret, algorithm=ALGORITHM)


def decode_token(token: str) -> dict:
    return jwt.decode(token, settings.jwt_secret, algorithms=[ALGORITHM])

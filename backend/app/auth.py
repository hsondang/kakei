import time
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import HTTPException, status

from app.config import settings

# Simple in-memory rate limit (resets on server restart)
_failed_attempts: list[float] = []
_MAX_ATTEMPTS = 5
_WINDOW_SECONDS = 300  # 5 minutes


def verify_password(plain_password: str) -> bool:
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            settings.app_password_hash.encode("utf-8"),
        )
    except Exception:
        return False


def create_access_token() -> str:
    expire = datetime.now(timezone.utc) + timedelta(
        minutes=settings.access_token_expire_minutes
    )
    payload = {
        "sub": "kakei-user",
        "exp": expire,
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=settings.algorithm)


def decode_access_token(token: str) -> dict:
    try:
        payload = jwt.decode(
            token, settings.secret_key, algorithms=[settings.algorithm]
        )
        if payload.get("sub") != "kakei-user":
            raise HTTPException(status_code=401, detail="Invalid token")
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )


def check_rate_limit() -> None:
    global _failed_attempts
    now = time.time()
    _failed_attempts = [t for t in _failed_attempts if now - t < _WINDOW_SECONDS]
    if len(_failed_attempts) >= _MAX_ATTEMPTS:
        raise HTTPException(
            status_code=429,
            detail="Too many failed login attempts. Try again in 5 minutes.",
        )


def record_failed_attempt() -> None:
    _failed_attempts.append(time.time())


def clear_failed_attempts() -> None:
    global _failed_attempts
    _failed_attempts = []

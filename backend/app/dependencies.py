from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.auth import decode_access_token
from app.database import get_db

_security = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_security),
) -> str:
    payload = decode_access_token(credentials.credentials)
    return payload["sub"]


# Convenient aliases for route dependency injection
CurrentUser = Depends(get_current_user)
DB = Depends(get_db)

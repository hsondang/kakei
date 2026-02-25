from fastapi import APIRouter, HTTPException

from app.auth import (
    check_rate_limit,
    clear_failed_attempts,
    create_access_token,
    record_failed_attempt,
    verify_password,
)
from app.config import settings
from app.schemas.auth import LoginRequest, TokenResponse

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(request: LoginRequest) -> TokenResponse:
    check_rate_limit()

    if not verify_password(request.password):
        record_failed_attempt()
        raise HTTPException(status_code=401, detail="Incorrect password")

    clear_failed_attempts()
    return TokenResponse(
        access_token=create_access_token(),
        token_type="bearer",
        expires_in=settings.access_token_expire_minutes * 60,
    )

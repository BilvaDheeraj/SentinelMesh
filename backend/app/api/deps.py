from __future__ import annotations

from fastapi import Depends, HTTPException, Query, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import User
from app.db.postgres import get_db
from app.services.auth_service import AuthService

__all__ = ["get_current_user", "get_optional_user"]

_bearer = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    if not credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return await AuthService(db).get_current_user(credentials.credentials)


async def get_optional_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer),
    token: str | None = Query(None, description="Optional access token for EventSource"),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    raw_token = credentials.credentials if credentials else token
    if not raw_token:
        return None
    try:
        return await AuthService(db).get_current_user(raw_token)
    except HTTPException:
        return None

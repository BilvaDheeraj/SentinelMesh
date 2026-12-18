from fastapi import APIRouter

from app.schemas.health import HealthResponse
from settings import settings

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Liveness probe")
async def health_check() -> HealthResponse:
    return HealthResponse(status="ok", service="sentinel-mesh", version=settings.APP_VERSION)

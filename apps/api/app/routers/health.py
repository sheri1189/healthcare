from typing import Annotated

from fastapi import APIRouter, Depends

from app import __version__
from app.core.config import get_settings
from app.schemas.health import HealthResponse, ProbeStatus
from app.services.health import check_database, check_supabase

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health(
    database: Annotated[ProbeStatus, Depends(check_database)],
    supabase: Annotated[ProbeStatus, Depends(check_supabase)],
) -> HealthResponse:
    healthy = database != "unavailable" and supabase != "unavailable"
    return HealthResponse(
        status="ok" if healthy else "degraded",
        app=get_settings().app_name,
        version=__version__,
        database=database,
        supabase=supabase,
    )

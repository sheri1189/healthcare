import asyncio
import logging

from sqlalchemy import text

from app.core.config import get_settings
from app.core.db import get_engine
from app.core.supabase import PROBE_TIMEOUT_SECONDS, ping_auth_service
from app.schemas.health import ProbeStatus

logger = logging.getLogger(__name__)


async def _query_database() -> None:
    async with get_engine().connect() as connection:
        await connection.execute(text("select 1"))


async def check_database() -> ProbeStatus:
    if not get_settings().database_url:
        return "not_configured"
    try:
        await asyncio.wait_for(_query_database(), timeout=PROBE_TIMEOUT_SECONDS)
    except Exception as exc:
        logger.warning("database probe failed: %s", type(exc).__name__)
        return "unavailable"
    return "ok"


async def check_supabase() -> ProbeStatus:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_secret_key.get_secret_value():
        return "not_configured"
    try:
        reachable = await ping_auth_service()
    except Exception as exc:
        logger.warning("supabase probe failed: %s", type(exc).__name__)
        return "unavailable"
    return "ok" if reachable else "unavailable"

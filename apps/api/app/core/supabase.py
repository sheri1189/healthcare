from functools import lru_cache

import httpx
from supabase import Client, create_client

from app.core.config import get_settings

PROBE_TIMEOUT_SECONDS = 5.0


@lru_cache
def get_admin_client() -> Client:
    settings = get_settings()
    return create_client(settings.supabase_url, settings.supabase_secret_key.get_secret_value())


async def ping_auth_service() -> bool:
    settings = get_settings()
    url = f"{settings.supabase_url}/auth/v1/health"
    headers = {"apikey": settings.supabase_secret_key.get_secret_value()}
    async with httpx.AsyncClient(timeout=PROBE_TIMEOUT_SECONDS) as client:
        response = await client.get(url, headers=headers)
    return response.status_code == 200

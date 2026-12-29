import logging
from uuid import UUID

import httpx

from app.core.config import get_settings

logger = logging.getLogger("shifora.realtime")


async def broadcast_queue(
    clinic_id: UUID,
    current_number: int | None,
    waiting_count: int,
    transport: httpx.AsyncBaseTransport | None = None,
) -> bool:
    settings = get_settings()
    secret = settings.supabase_secret_key.get_secret_value()
    if not settings.realtime_enabled or not settings.supabase_url or not secret:
        return False
    payload = {
        "messages": [
            {
                "topic": f"clinic-{clinic_id}-queue",
                "event": "token_update",
                "payload": {"current_number": current_number, "waiting_count": waiting_count},
                "private": False,
            }
        ]
    }
    headers = {
        "apikey": secret,
        "Authorization": f"Bearer {secret}",
        "Content-Type": "application/json",
    }
    try:
        async with httpx.AsyncClient(transport=transport, timeout=5.0) as client:
            response = await client.post(
                f"{settings.supabase_url}/realtime/v1/api/broadcast", json=payload, headers=headers
            )
        if response.status_code >= 400:
            logger.warning("queue broadcast failed code=%s", response.status_code)
            return False
    except httpx.HTTPError as error:
        logger.warning("queue broadcast failed type=%s", type(error).__name__)
        return False
    return True

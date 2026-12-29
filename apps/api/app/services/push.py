import logging
from typing import Any
from uuid import UUID

import httpx
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.push import PushToken

logger = logging.getLogger("shifora.push")

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"
PUSH_TITLE = "Shifora"
PUSH_BODY = "A family member may need you"


def build_messages(
    tokens: list[str], body: str = PUSH_BODY, data_type: str = "caregiver_alert"
) -> list[dict[str, Any]]:
    return [
        {"to": token, "title": PUSH_TITLE, "body": body, "data": {"type": data_type}}
        for token in tokens
    ]


async def send_push(
    session: AsyncSession,
    user_id: UUID,
    body: str,
    data_type: str,
    transport: httpx.AsyncBaseTransport | None = None,
) -> int:
    from app.core.config import get_settings

    if not get_settings().push_enabled:
        return 0
    rows = (
        (await session.execute(select(PushToken).where(PushToken.user_id == user_id)))
        .scalars()
        .all()
    )
    if not rows:
        return 0
    messages = build_messages([row.token for row in rows], body, data_type)
    try:
        async with httpx.AsyncClient(transport=transport, timeout=10.0) as client:
            response = await client.post(EXPO_PUSH_URL, json=messages)
            response.raise_for_status()
            payload: Any = response.json()
    except (httpx.HTTPError, ValueError):
        logger.warning("push send failed")
        return 0
    tickets = payload.get("data") if isinstance(payload, dict) else None
    if not isinstance(tickets, list):
        logger.warning("push response was not understood")
        return 0
    sent = 0
    stale: list[str] = []
    for row, ticket in zip(rows, tickets, strict=False):
        if isinstance(ticket, dict) and ticket.get("status") == "ok":
            sent += 1
            continue
        details = ticket.get("details") if isinstance(ticket, dict) else None
        code = details.get("error") if isinstance(details, dict) else None
        logger.warning("push ticket error %s", code or "unknown")
        if code == "DeviceNotRegistered":
            stale.append(row.token)
    if stale:
        await session.execute(delete(PushToken).where(PushToken.token.in_(stale)))
        await session.commit()
    return sent


async def send_caregiver_push(
    session: AsyncSession,
    grantee_user_id: UUID,
    transport: httpx.AsyncBaseTransport | None = None,
) -> int:
    return await send_push(session, grantee_user_id, PUSH_BODY, "caregiver_alert", transport)

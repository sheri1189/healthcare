import json
from typing import Any
from uuid import UUID

import httpx
import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.push import PushToken
from app.services import caregiver_alerts
from app.services.caregiver_alerts import scan_missed_doses
from app.services.push import send_caregiver_push
from tests.conftest import TokenFactory
from tests.test_caregivers import _due_setup, consent
from tests.test_medicines import onboard

TOKEN = "ExponentPushToken[fictional-token-123]"


async def test_register_requires_consent_and_auth(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    body = {"token": TOKEN, "platform": "android"}
    assert (await client.post("/api/v1/me/push-tokens", json=body)).status_code == 401
    headers, _ = await onboard(client, make_token, user_a)
    denied = await client.post("/api/v1/me/push-tokens", json=body, headers=headers)
    assert denied.status_code == 403
    assert denied.json()["code"] == "consent_required"
    await consent(client, headers, "caregiver_alerts")
    created = await client.post("/api/v1/me/push-tokens", json=body, headers=headers)
    assert created.status_code == 200, created.text
    again = await client.post(
        "/api/v1/me/push-tokens",
        json={"token": TOKEN, "platform": "ios"},
        headers=headers,
    )
    assert again.status_code == 200


async def test_other_user_cannot_delete_token(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    headers, _ = await onboard(client, make_token, user_a)
    other, _ = await onboard(client, make_token, user_b)
    await consent(client, headers, "caregiver_alerts")
    body = {"token": TOKEN, "platform": "android"}
    await client.post("/api/v1/me/push-tokens", json=body, headers=headers)
    await client.request("DELETE", "/api/v1/me/push-tokens", json=body, headers=other)
    async with session_factory() as session:
        rows = (await session.execute(select(PushToken))).scalars().all()
    assert len(rows) == 1
    removed = await client.request("DELETE", "/api/v1/me/push-tokens", json=body, headers=headers)
    assert removed.status_code == 200
    async with session_factory() as session:
        rows = (await session.execute(select(PushToken))).scalars().all()
    assert rows == []


async def test_alert_creation_sends_generic_push(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _, _, caregiver, now = await _due_setup(
        client, make_token, session_factory, user_a, user_b, True
    )
    await consent(client, caregiver, "caregiver_alerts")
    await client.post(
        "/api/v1/me/push-tokens",
        json={"token": TOKEN, "platform": "android"},
        headers=caregiver,
    )
    sent: list[UUID] = []

    async def fake_send(session: AsyncSession, grantee_id: UUID) -> int:
        sent.append(grantee_id)
        return 1

    monkeypatch.setattr(caregiver_alerts, "send_caregiver_push", fake_send)
    async with session_factory() as session:
        created = await scan_missed_doses(session, now, 60)
    assert created == 1
    assert sent == [user_b]


async def test_send_push_payload_has_no_health_data(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
) -> None:
    headers, _ = await onboard(client, make_token, user_a)
    await consent(client, headers, "caregiver_alerts")
    await client.post(
        "/api/v1/me/push-tokens",
        json={"token": TOKEN, "platform": "ios"},
        headers=headers,
    )
    captured: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        captured.update(json.loads(request.content)[0])
        return httpx.Response(200, json={"data": [{"status": "ok", "id": "ticket-1"}]})

    async with session_factory() as session:
        sent = await send_caregiver_push(session, user_a, httpx.MockTransport(handler))
    assert sent == 1
    assert captured["to"] == TOKEN
    assert captured["body"] == "A family member may need you"
    assert captured["data"] == {"type": "caregiver_alert"}
    assert "Samplecillin" not in json.dumps(captured)


async def test_device_not_registered_removes_token_and_no_tokens_is_safe(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    async with session_factory() as session:
        assert await send_caregiver_push(session, user_b) == 0
    headers, _ = await onboard(client, make_token, user_a)
    await consent(client, headers, "caregiver_alerts")
    await client.post(
        "/api/v1/me/push-tokens",
        json={"token": TOKEN, "platform": "android"},
        headers=headers,
    )

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "data": [
                    {
                        "status": "error",
                        "message": "not registered",
                        "details": {"error": "DeviceNotRegistered"},
                    }
                ]
            },
        )

    async with session_factory() as session:
        sent = await send_caregiver_push(session, user_a, httpx.MockTransport(handler))
    assert sent == 0
    async with session_factory() as session:
        rows = (await session.execute(select(PushToken))).scalars().all()
    assert rows == []

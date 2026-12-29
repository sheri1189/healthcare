from datetime import UTC, datetime, timedelta
from uuid import UUID

from httpx import AsyncClient
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.share import ShareLink
from tests.conftest import TokenFactory
from tests.test_medicines import create, medicine, onboard


async def grant_share(client: AsyncClient, headers: dict[str, str]) -> None:
    response = await client.post("/api/v1/consents", json={"type": "share_record"}, headers=headers)
    assert response.status_code in (200, 201), response.text


async def make_link(
    client: AsyncClient, headers: dict[str, str], profile_id: str
) -> dict[str, object]:
    response = await client.post(
        "/api/v1/share-links", json={"profile_id": profile_id}, headers=headers
    )
    assert response.status_code == 201, response.text
    body: dict[str, object] = response.json()
    return body


async def test_create_and_public_read(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await create(client, headers, profile_id, medicine())
    await grant_share(client, headers)
    link = await make_link(client, headers, profile_id)
    assert link["scope"] == "view"
    read = await client.get(f"/api/v1/shared/{link['token']}")
    assert read.status_code == 200, read.text
    body = read.json()
    assert body["medicines"][0]["name"] == "Samplecillin"
    assert "documents" not in body
    assert "vitals" not in body
    assert "emergency_contacts" not in body
    assert "birth_date" not in body


async def test_consent_required(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    response = await client.post(
        "/api/v1/share-links", json={"profile_id": profile_id}, headers=headers
    )
    assert response.status_code == 403
    assert response.json()["code"] == "consent_required"


async def test_other_user_cannot_create_or_revoke(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    other, _ = await onboard(client, make_token, user_b)
    await grant_share(client, headers)
    await grant_share(client, other)
    refused = await client.post(
        "/api/v1/share-links", json={"profile_id": profile_id}, headers=other
    )
    assert refused.status_code == 404
    link = await make_link(client, headers, profile_id)
    refused_delete = await client.delete(f"/api/v1/share-links/{link['id']}", headers=other)
    assert refused_delete.status_code == 404
    assert (await client.get(f"/api/v1/shared/{link['token']}")).status_code == 200


async def test_revoked_link_is_404(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_share(client, headers)
    link = await make_link(client, headers, profile_id)
    deleted = await client.delete(f"/api/v1/share-links/{link['id']}", headers=headers)
    assert deleted.status_code == 204
    assert (await client.get(f"/api/v1/shared/{link['token']}")).status_code == 404


async def test_expired_link_is_404(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_share(client, headers)
    link = await make_link(client, headers, profile_id)
    async with session_factory() as session:
        await session.execute(
            update(ShareLink)
            .where(ShareLink.id == UUID(str(link["id"])))
            .values(expires_at=datetime.now(UTC) - timedelta(hours=1))
        )
        await session.commit()
    assert (await client.get(f"/api/v1/shared/{link['token']}")).status_code == 404
    assert (await client.get("/api/v1/shared/not-a-real-token")).status_code == 404

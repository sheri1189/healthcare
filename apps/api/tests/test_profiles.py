from uuid import UUID, uuid4

from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.audit import AuditLog
from tests.conftest import TokenFactory, bearer
from tests.test_medicines import create as create_medicine
from tests.test_medicines import onboard as onboard_profile

ONBOARD = {"age_confirmed": True, "role": "patient", "language": "en", "theme": "system"}
PARENT = {
    "name": "Fictional Parent",
    "relation": "parent",
    "birth_date": "1958-04-02",
    "sex": "female",
    "blood_group": "O+",
    "allergies": ["Dust", "dust"],
    "conditions": ["Hypertension"],
    "emergency_contacts": [{"name": "Fictional Child", "phone": "03001234567"}],
}


async def onboard(client: AsyncClient, make_token: TokenFactory, user: UUID) -> dict[str, str]:
    headers = bearer(make_token(user, email=f"{user.hex[:6]}@example.test"))
    response = await client.post("/api/v1/me/onboard", json=ONBOARD, headers=headers)
    assert response.status_code == 200
    return headers


async def test_onboarding_creates_self_profile(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers = await onboard(client, make_token, user_a)
    response = await client.get("/api/v1/profiles", headers=headers)
    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert body["items"][0]["relation"] == "self"


async def test_profiles_require_authentication(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/profiles")).status_code == 401
    assert (await client.post("/api/v1/profiles", json=PARENT)).status_code == 401


async def test_create_read_update_delete_profile(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers = await onboard(client, make_token, user_a)
    created = await client.post("/api/v1/profiles", json=PARENT, headers=headers)
    assert created.status_code == 201
    profile = created.json()
    assert profile["allergies"] == ["Dust"]
    profile_id = profile["id"]

    read = await client.get(f"/api/v1/profiles/{profile_id}", headers=headers)
    assert read.status_code == 200

    updated = await client.patch(
        f"/api/v1/profiles/{profile_id}",
        json={"name": "Fictional Parent Updated", "blood_group": None},
        headers=headers,
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Fictional Parent Updated"
    assert updated.json()["blood_group"] is None
    assert updated.json()["sex"] == "female"

    deleted = await client.delete(f"/api/v1/profiles/{profile_id}", headers=headers)
    assert deleted.status_code == 204
    gone = await client.get(f"/api/v1/profiles/{profile_id}", headers=headers)
    assert gone.status_code == 404
    listing = await client.get("/api/v1/profiles", headers=headers)
    assert listing.json()["total"] == 1


async def test_other_user_cannot_read_update_or_delete(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    headers_a = await onboard(client, make_token, user_a)
    headers_b = await onboard(client, make_token, user_b)
    created = await client.post("/api/v1/profiles", json=PARENT, headers=headers_a)
    profile_id = created.json()["id"]

    for response in (
        await client.get(f"/api/v1/profiles/{profile_id}", headers=headers_b),
        await client.patch(f"/api/v1/profiles/{profile_id}", json={"name": "X"}, headers=headers_b),
        await client.delete(f"/api/v1/profiles/{profile_id}", headers=headers_b),
    ):
        assert response.status_code == 404
        assert response.json()["code"] == "profile_not_found"

    listing = await client.get("/api/v1/profiles", headers=headers_b)
    assert listing.json()["total"] == 1
    assert listing.json()["items"][0]["relation"] == "self"

    still_there = await client.get(f"/api/v1/profiles/{profile_id}", headers=headers_a)
    assert still_there.status_code == 200


async def test_unknown_profile_is_not_found(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers = await onboard(client, make_token, user_a)
    response = await client.get(f"/api/v1/profiles/{uuid4()}", headers=headers)
    assert response.status_code == 404


async def test_self_profile_cannot_be_deleted_or_recreated(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers = await onboard(client, make_token, user_a)
    listing = await client.get("/api/v1/profiles", headers=headers)
    self_id = listing.json()["items"][0]["id"]
    deleted = await client.delete(f"/api/v1/profiles/{self_id}", headers=headers)
    assert deleted.status_code == 409
    assert deleted.json()["code"] == "cannot_delete_self"
    second_self = await client.post(
        "/api/v1/profiles", json={**PARENT, "relation": "self"}, headers=headers
    )
    assert second_self.status_code == 422


async def test_self_relation_cannot_change_and_must_stay_adult(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers = await onboard(client, make_token, user_a)
    listing = await client.get("/api/v1/profiles", headers=headers)
    self_id = listing.json()["items"][0]["id"]
    relation = await client.patch(
        f"/api/v1/profiles/{self_id}", json={"relation": "parent"}, headers=headers
    )
    assert relation.status_code == 422
    young = await client.patch(
        f"/api/v1/profiles/{self_id}", json={"birth_date": "2020-01-01"}, headers=headers
    )
    assert young.status_code == 422
    assert young.json()["code"] == "underage"
    adult = await client.patch(
        f"/api/v1/profiles/{self_id}", json={"birth_date": "1990-01-01"}, headers=headers
    )
    assert adult.status_code == 200


async def test_children_may_be_under_eighteen_but_not_future_dated(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers = await onboard(client, make_token, user_a)
    child = await client.post(
        "/api/v1/profiles",
        json={"name": "Fictional Child", "relation": "child", "birth_date": "2022-06-01"},
        headers=headers,
    )
    assert child.status_code == 201
    future = await client.post(
        "/api/v1/profiles",
        json={"name": "Nobody", "relation": "child", "birth_date": "2999-01-01"},
        headers=headers,
    )
    assert future.status_code == 422


async def test_validation_rejects_bad_values(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers = await onboard(client, make_token, user_a)
    for payload in (
        {**PARENT, "name": "   "},
        {**PARENT, "blood_group": "Z+"},
        {**PARENT, "sex": "unknown"},
        {**PARENT, "allergies": ["x"] * 21},
        {**PARENT, "emergency_contacts": [{"name": "A", "phone": "1"}]},
    ):
        response = await client.post("/api/v1/profiles", json=payload, headers=headers)
        assert response.status_code == 422


async def test_profile_access_is_audited(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
) -> None:
    headers = await onboard(client, make_token, user_a)
    created = await client.post("/api/v1/profiles", json=PARENT, headers=headers)
    profile_id = UUID(created.json()["id"])
    await client.get(f"/api/v1/profiles/{profile_id}", headers=headers)
    async with session_factory() as session:
        rows = (
            (await session.execute(select(AuditLog).where(AuditLog.entity_id == profile_id)))
            .scalars()
            .all()
        )
    actions = {row.action for row in rows}
    assert {"profile.create", "profile.read"} <= actions
    assert all(row.actor_id == user_a for row in rows)


async def test_profile_pdf_export(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    headers, profile_id = await onboard_profile(client, make_token, user_a)
    await create_medicine(client, headers, profile_id)
    response = await client.get(f"/api/v1/profiles/{profile_id}/export.pdf", headers=headers)
    assert response.status_code == 200, response.text
    assert response.headers["content-type"] == "application/pdf"
    assert response.content.startswith(b"%PDF")
    assert b"Samplecillin" in response.content
    profile = await client.get(f"/api/v1/profiles/{profile_id}", headers=headers)
    assert profile.json()["name"].encode() in response.content
    other, _ = await onboard_profile(client, make_token, user_b)
    refused = await client.get(f"/api/v1/profiles/{profile_id}/export.pdf", headers=other)
    assert refused.status_code == 404

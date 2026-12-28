from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.reference import MedicineRef
from app.services.duplicates import brand_key
from tests.conftest import TokenFactory
from tests.test_medicines import create, medicine, onboard

ROWS = (
    ("Fevrex", "paracetamol"),
    ("Painoff", "paracetamol"),
    ("Examplefen", "ibuprofen"),
)


@pytest.fixture(autouse=True)
async def reference(session_factory: async_sessionmaker[AsyncSession]) -> None:
    async with session_factory() as session:
        for name, salt in ROWS:
            session.add(
                MedicineRef(brand_name=name, brand_key=brand_key(name), salt=salt, source="sample")
            )
        await session.commit()


async def check(
    client: AsyncClient, headers: dict[str, str], profile_id: str, names: list[str]
) -> dict[str, object]:
    response = await client.post(
        "/api/v1/duplicates/check",
        json={"profile_id": profile_id, "names": names},
        headers=headers,
    )
    assert response.status_code == 200, response.text
    body: dict[str, object] = response.json()
    return body


async def test_requires_authentication(client: AsyncClient) -> None:
    response = await client.post(
        "/api/v1/duplicates/check", json={"profile_id": str(uuid4()), "names": []}
    )
    assert response.status_code == 401


async def test_same_salt_in_new_names_is_flagged(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    body = await check(client, headers, profile_id, ["Fevrex", "PAINOFF", "Examplefen"])
    assert body["data_source"] == "sample"
    assert body["alerts"] == [{"salt": "paracetamol", "names": ["Fevrex", "PAINOFF"]}]


async def test_matches_existing_active_medicine(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await create(client, headers, profile_id, medicine(name="Fevrex"))
    body = await check(client, headers, profile_id, ["Painoff"])
    assert body["alerts"] == [{"salt": "paracetamol", "names": ["Fevrex", "Painoff"]}]


async def test_different_salts_and_unknown_names_are_not_flagged(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    body = await check(client, headers, profile_id, ["Fevrex", "Examplefen", "Unknownol"])
    assert body["alerts"] == []


async def test_same_brand_twice_is_flagged(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    body = await check(client, headers, profile_id, ["Fevrex", "fevrex"])
    assert body["alerts"] == [{"salt": "paracetamol", "names": ["Fevrex", "fevrex"]}]


async def test_other_user_is_denied(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    _, profile_a = await onboard(client, make_token, user_a)
    headers_b, _ = await onboard(client, make_token, user_b)
    response = await client.post(
        "/api/v1/duplicates/check",
        json={"profile_id": profile_a, "names": ["Fevrex"]},
        headers=headers_b,
    )
    assert response.status_code == 404


async def test_unknown_names_and_message_are_reported(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    body = await check(client, headers, profile_id, ["Fevrex", "Unknownol", "Unknownol"])
    assert body["unknown_names"] == ["Unknownol"]
    assert "pharmacist" in str(body["message"]).lower()
    only_unknown = await check(client, headers, profile_id, ["Unknownol"])
    assert only_unknown["data_source"] == "none"


async def test_expired_and_future_schedules_are_ignored(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    from datetime import timedelta

    from app.services.dosing import karachi_today

    headers, profile_id = await onboard(client, make_token, user_a)
    today = karachi_today()
    await create(
        client,
        headers,
        profile_id,
        medicine(
            name="Fevrex",
            start_date=(today - timedelta(days=30)).isoformat(),
            duration_days=5,
        ),
    )
    await create(
        client,
        headers,
        profile_id,
        medicine(
            name="Painoff",
            start_date=(today + timedelta(days=5)).isoformat(),
            duration_days=5,
        ),
    )
    body = await check(client, headers, profile_id, [])
    assert body["alerts"] == []

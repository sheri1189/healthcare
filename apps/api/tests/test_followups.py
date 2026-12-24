from datetime import timedelta
from uuid import UUID, uuid4

from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.followup import Followup
from app.services.dosing import karachi_today
from tests.conftest import TokenFactory
from tests.test_medicines import create, onboard


async def make_due(factory: async_sessionmaker[AsyncSession], days: int) -> None:
    async with factory() as session:
        await session.execute(
            update(Followup).values(due_on=karachi_today() - timedelta(days=days))
        )
        await session.commit()


async def test_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(f"/api/v1/followups?profile_id={uuid4()}")).status_code == 401
    assert (await client.post(f"/api/v1/followups/{uuid4()}/answer")).status_code == 401


async def test_creating_a_prescription_schedules_day_3_7_and_14(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await create(client, headers, profile_id)
    response = await client.get(f"/api/v1/followups?profile_id={profile_id}", headers=headers)
    assert response.status_code == 200
    body = response.json()
    assert [item["day_number"] for item in body] == [3, 7, 14]
    assert all(item["due"] is False for item in body)
    assert body[0]["medicine_names"] == ["Samplecillin"]
    assert body[0]["due_on"] == (karachi_today() + timedelta(days=3)).isoformat()


async def test_answer_before_due_is_rejected(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await create(client, headers, profile_id)
    first = (
        await client.get(f"/api/v1/followups?profile_id={profile_id}", headers=headers)
    ).json()[0]
    response = await client.post(
        f"/api/v1/followups/{first['id']}/answer", json={"answer": "better"}, headers=headers
    )
    assert response.status_code == 409
    assert response.json()["code"] == "followup_not_due"


async def test_answer_once_and_worse_prompts_contact(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await create(client, headers, profile_id)
    await make_due(session_factory, 0)
    pending = (
        await client.get(f"/api/v1/followups?profile_id={profile_id}", headers=headers)
    ).json()
    assert pending[0]["due"] is True
    answered = await client.post(
        f"/api/v1/followups/{pending[0]['id']}/answer", json={"answer": "worse"}, headers=headers
    )
    assert answered.status_code == 200
    assert answered.json()["answer"] == "worse"
    assert answered.json()["contact_doctor"] is True
    again = await client.post(
        f"/api/v1/followups/{pending[0]['id']}/answer", json={"answer": "better"}, headers=headers
    )
    assert again.status_code == 409
    assert again.json()["code"] == "followup_answered"
    remaining = (
        await client.get(f"/api/v1/followups?profile_id={profile_id}", headers=headers)
    ).json()
    assert pending[0]["id"] not in [item["id"] for item in remaining]
    everything = (
        await client.get(
            f"/api/v1/followups?profile_id={profile_id}&pending_only=false", headers=headers
        )
    ).json()
    assert len(everything) == 3


async def test_invalid_answer_is_rejected(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await create(client, headers, profile_id)
    await make_due(session_factory, 0)
    first = (
        await client.get(f"/api/v1/followups?profile_id={profile_id}", headers=headers)
    ).json()[0]
    response = await client.post(
        f"/api/v1/followups/{first['id']}/answer", json={"answer": "cured"}, headers=headers
    )
    assert response.status_code == 422


async def test_other_user_cannot_read_or_answer(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    user_b: UUID,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    headers_a, profile_a = await onboard(client, make_token, user_a)
    headers_b, _ = await onboard(client, make_token, user_b)
    await create(client, headers_a, profile_a)
    await make_due(session_factory, 0)
    first = (
        await client.get(f"/api/v1/followups?profile_id={profile_a}", headers=headers_a)
    ).json()[0]
    listing = await client.get(f"/api/v1/followups?profile_id={profile_a}", headers=headers_b)
    assert listing.status_code == 404
    answer = await client.post(
        f"/api/v1/followups/{first['id']}/answer", json={"answer": "same"}, headers=headers_b
    )
    assert answer.status_code == 404
    async with session_factory() as session:
        row = (
            await session.execute(select(Followup).where(Followup.id == UUID(first["id"])))
        ).scalar_one()
        assert row.answer is None


async def test_deleted_prescription_hides_its_checkins(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    created = await create(client, headers, profile_id)
    deleted = await client.delete(f"/api/v1/prescriptions/{created['id']}", headers=headers)
    assert deleted.status_code == 204
    response = await client.get(f"/api/v1/followups?profile_id={profile_id}", headers=headers)
    assert response.json() == []

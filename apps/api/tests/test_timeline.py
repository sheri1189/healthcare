from datetime import datetime
from uuid import UUID, uuid4

from httpx import AsyncClient

from tests.conftest import MemoryFileStore, TokenFactory
from tests.test_documents import onboard, png_bytes, upload
from tests.test_medicines import create


async def test_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(f"/api/v1/timeline?profile_id={uuid4()}")).status_code == 401


async def test_timeline_merges_sources(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, file_store: MemoryFileStore
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    empty = await client.get(f"/api/v1/timeline?profile_id={profile_id}", headers=headers)
    assert empty.status_code == 200
    assert empty.json()["items"] == []
    assert (await upload(client, headers, profile_id, png_bytes())).status_code == 201
    await client.post(
        "/api/v1/vitals",
        json={"profile_id": profile_id, "type": "blood_pressure", "value_1": 120, "value_2": 80},
        headers=headers,
    )
    await create(client, headers, profile_id)
    response = await client.get(f"/api/v1/timeline?profile_id={profile_id}", headers=headers)
    body = response.json()
    assert body["total"] == 3
    kinds = {item["kind"] for item in body["items"]}
    assert kinds == {"document", "vital", "medicine"}
    vital = next(item for item in body["items"] if item["kind"] == "vital")
    assert vital["detail"] == "120/80 mmHg"
    medicine = next(item for item in body["items"] if item["kind"] == "medicine")
    assert medicine["detail"] == "Samplecillin"
    stamps = [datetime.fromisoformat(item["occurred_at"]) for item in body["items"]]
    assert stamps == sorted(stamps, reverse=True)


async def test_timeline_paginates(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    for value in (60, 61, 62):
        await client.post(
            "/api/v1/vitals",
            json={"profile_id": profile_id, "type": "weight", "value_1": value},
            headers=headers,
        )
    first = await client.get(f"/api/v1/timeline?profile_id={profile_id}&limit=2", headers=headers)
    second = await client.get(
        f"/api/v1/timeline?profile_id={profile_id}&limit=2&page=2", headers=headers
    )
    assert len(first.json()["items"]) == 2
    assert len(second.json()["items"]) == 1
    assert first.json()["total"] == 3


async def test_timeline_other_user_is_denied(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    _, profile_a = await onboard(client, make_token, user_a)
    headers_b, _ = await onboard(client, make_token, user_b)
    response = await client.get(f"/api/v1/timeline?profile_id={profile_a}", headers=headers_b)
    assert response.status_code == 404


async def test_timeline_search_filters_by_text(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await create(client, headers, profile_id)
    await client.post(
        "/api/v1/vitals",
        json={"profile_id": profile_id, "type": "weight", "value_1": 70},
        headers=headers,
    )
    found = await client.get(
        f"/api/v1/timeline?profile_id={profile_id}&q=samplecillin", headers=headers
    )
    assert found.json()["total"] == 1
    assert found.json()["items"][0]["kind"] == "medicine"
    none = await client.get(f"/api/v1/timeline?profile_id={profile_id}&q=zzz", headers=headers)
    assert none.json()["total"] == 0
    assert none.json()["items"] == []

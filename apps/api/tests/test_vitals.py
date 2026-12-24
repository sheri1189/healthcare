from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from httpx import AsyncClient

from app.schemas.analytics import AdherenceDay
from app.services.analytics import compute_streak
from tests.conftest import TokenFactory
from tests.test_medicines import create, medicine, onboard


async def add(
    client: AsyncClient, headers: dict[str, str], profile_id: str, **fields: object
) -> dict[str, object]:
    body: dict[str, object] = {"profile_id": profile_id, "type": "weight", "value_1": 70.5}
    body.update(fields)
    response = await client.post("/api/v1/vitals", json=body, headers=headers)
    result: dict[str, object] = response.json()
    result["status_code"] = response.status_code
    return result


async def test_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(f"/api/v1/vitals?profile_id={uuid4()}")).status_code == 401
    assert (await client.get(f"/api/v1/analytics/patient?profile_id={uuid4()}")).status_code == 401


async def test_create_list_delete(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    bp = await add(client, headers, profile_id, type="blood_pressure", value_1=120, value_2=80)
    assert bp["status_code"] == 201
    assert bp["unit"] == "mmHg"
    sugar = await add(client, headers, profile_id, type="sugar", value_1=110)
    assert sugar["unit"] == "mg/dL"
    weight = await add(client, headers, profile_id)
    assert weight["unit"] == "kg"
    listing = await client.get(f"/api/v1/vitals?profile_id={profile_id}", headers=headers)
    assert listing.json()["total"] == 3
    only = await client.get(f"/api/v1/vitals?profile_id={profile_id}&type=sugar", headers=headers)
    assert only.json()["total"] == 1
    deleted = await client.delete(f"/api/v1/vitals/{weight['id']}", headers=headers)
    assert deleted.status_code == 204
    again = await client.delete(f"/api/v1/vitals/{weight['id']}", headers=headers)
    assert again.status_code == 404
    listing = await client.get(f"/api/v1/vitals?profile_id={profile_id}", headers=headers)
    assert listing.json()["total"] == 2


async def test_validation(client: AsyncClient, make_token: TokenFactory, user_a: UUID) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    bad: list[dict[str, object]] = [
        {"type": "blood_pressure", "value_1": 120},
        {"type": "blood_pressure", "value_1": 80, "value_2": 120},
        {"type": "blood_pressure", "value_1": 500, "value_2": 80},
        {"type": "sugar", "value_1": 5},
        {"type": "sugar", "value_1": 100, "value_2": 5},
        {"type": "weight", "value_1": 0},
        {"type": "weight", "value_1": 900},
        {"type": "pulse", "value_1": 70},
        {
            "type": "weight",
            "value_1": 70,
            "measured_at": (datetime.now(UTC) + timedelta(days=1)).isoformat(),
        },
    ]
    for fields in bad:
        result = await add(client, headers, profile_id, **fields)
        assert result["status_code"] == 422, fields


async def test_other_user_is_denied(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    headers_a, profile_a = await onboard(client, make_token, user_a)
    headers_b, _ = await onboard(client, make_token, user_b)
    created = await add(client, headers_a, profile_a)
    assert (await add(client, headers_b, profile_a))["status_code"] == 404
    listing = await client.get(f"/api/v1/vitals?profile_id={profile_a}", headers=headers_b)
    assert listing.status_code == 404
    deleted = await client.delete(f"/api/v1/vitals/{created['id']}", headers=headers_b)
    assert deleted.status_code == 404
    stats = await client.get(f"/api/v1/analytics/patient?profile_id={profile_a}", headers=headers_b)
    assert stats.status_code == 404


async def test_patient_analytics(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    empty = await client.get(
        f"/api/v1/analytics/patient?profile_id={profile_id}&days=7", headers=headers
    )
    assert empty.status_code == 200
    assert empty.json()["adherence_percent"] is None
    assert len(empty.json()["daily"]) == 7
    await create(client, headers, profile_id, medicine(duration_days=None))
    result = await client.get(
        f"/api/v1/analytics/patient?profile_id={profile_id}&days=30", headers=headers
    )
    body = result.json()
    assert len(body["daily"]) == 30
    totals = body["totals"]
    assert totals["taken"] == 0
    assert totals["missed"] + totals["due"] + totals["skipped"] >= 0
    invalid = await client.get(
        f"/api/v1/analytics/patient?profile_id={profile_id}&days=5", headers=headers
    )
    assert invalid.status_code == 422


def day(
    offset: int, taken: int = 0, skipped: int = 0, missed: int = 0, due: int = 0
) -> AdherenceDay:
    base = datetime(2026, 1, 10, tzinfo=UTC).date()
    return AdherenceDay(
        day=base + timedelta(days=offset), taken=taken, skipped=skipped, missed=missed, due=due
    )


def test_streak_counts_clean_days() -> None:
    assert compute_streak([day(0, taken=2), day(1, taken=2), day(2, taken=2)]) == 3


def test_streak_breaks_on_miss() -> None:
    assert compute_streak([day(0, taken=2), day(1, missed=1), day(2, taken=2)]) == 1


def test_streak_skips_days_without_doses() -> None:
    assert compute_streak([day(0, taken=1), day(1), day(2, taken=1)]) == 2


def test_streak_today_pending_does_not_break() -> None:
    assert compute_streak([day(0, taken=1), day(1, taken=1), day(2, due=2)]) == 2


def test_streak_zero_when_nothing() -> None:
    assert compute_streak([day(0), day(1)]) == 0

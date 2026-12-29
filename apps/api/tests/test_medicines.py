from datetime import time, timedelta
from uuid import UUID, uuid4

from httpx import AsyncClient

from app.services.dosing import karachi_today, local_to_utc
from tests.conftest import TokenFactory, bearer

ONBOARD = {"age_confirmed": True, "role": "patient", "language": "en", "theme": "system"}


def medicine(**overrides: object) -> dict[str, object]:
    body: dict[str, object] = {
        "name": "Samplecillin",
        "strength": "500 mg",
        "frequency": "twice_daily",
        "times": ["08:00", "20:00"],
        "timing": "after_food",
        "duration_days": 5,
    }
    body.update(overrides)
    return body


async def onboard(
    client: AsyncClient, make_token: TokenFactory, user: UUID
) -> tuple[dict[str, str], str]:
    headers = bearer(make_token(user, email=f"{user.hex[:6]}@example.test"))
    await client.post("/api/v1/me/onboard", json=ONBOARD, headers=headers)
    profiles = await client.get("/api/v1/profiles", headers=headers)
    return headers, profiles.json()["items"][0]["id"]


async def create(
    client: AsyncClient, headers: dict[str, str], profile_id: str, *items: dict[str, object]
) -> dict[str, object]:
    response = await client.post(
        "/api/v1/prescriptions",
        json={"profile_id": profile_id, "items": list(items) or [medicine()]},
        headers=headers,
    )
    assert response.status_code == 201, response.text
    body: dict[str, object] = response.json()
    return body


async def test_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get(f"/api/v1/prescriptions?profile_id={uuid4()}")).status_code == 401
    assert (await client.get("/api/v1/doses")).status_code == 401


async def test_create_list_read(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    created = await create(client, headers, profile_id)
    item = created["items"][0]  # type: ignore[index]
    assert created["source"] == "manual"
    assert created["is_sample"] is False
    assert created["verification_status"] == "unverified"
    assert item["confirmed_at"] is not None
    assert item["schedule"]["times"] == ["08:00", "20:00"]
    assert item["schedule"]["end_date"] is not None

    listing = await client.get(f"/api/v1/prescriptions?profile_id={profile_id}", headers=headers)
    assert listing.json()["total"] == 1
    read = await client.get(f"/api/v1/prescriptions/{created['id']}", headers=headers)
    assert read.status_code == 200


async def test_frequency_presets_validate(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    good = [
        medicine(frequency="once_daily", times=["09:00"]),
        medicine(frequency="thrice_daily", times=["08:00", "14:00", "20:00"]),
        medicine(frequency="every_n_hours", times=["06:00"], interval_hours=6),
        medicine(frequency="weekly", times=["10:00"], weekday=2),
        medicine(frequency="as_needed", times=[], duration_days=None),
    ]
    for body in good:
        await create(client, headers, profile_id, body)
    bad = [
        medicine(times=["08:00"]),
        medicine(times=["08:00", "08:00"]),
        medicine(times=["8:00", "20:00"]),
        medicine(frequency="every_n_hours", times=["06:00"], interval_hours=5),
        medicine(frequency="every_n_hours", times=["06:00"]),
        medicine(frequency="weekly", times=["10:00"]),
        medicine(frequency="once_daily", times=["10:00"], weekday=1),
        medicine(frequency="as_needed", times=["10:00"]),
        medicine(name="  "),
        medicine(duration_days=0),
        medicine(duration_days=400),
        medicine(frequency="every_hour"),
    ]
    for body in bad:
        response = await client.post(
            "/api/v1/prescriptions",
            json={"profile_id": profile_id, "items": [body]},
            headers=headers,
        )
        assert response.status_code == 422, body


async def test_as_needed_has_no_doses(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await create(client, headers, profile_id, medicine(frequency="as_needed", times=[]))
    today = karachi_today().isoformat()
    doses = await client.get(
        f"/api/v1/doses?profile_id={profile_id}&from_date={today}&to_date={today}", headers=headers
    )
    assert doses.json() == []


async def test_update_item_rebuilds_schedule(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    created = await create(client, headers, profile_id)
    item_id = created["items"][0]["id"]  # type: ignore[index]
    updated = await client.patch(
        f"/api/v1/prescriptions/{created['id']}/items/{item_id}",
        json={"frequency": "once_daily", "times": ["09:15"], "name": "Examplefen"},
        headers=headers,
    )
    assert updated.status_code == 200
    item = updated.json()["items"][0]
    assert item["name"] == "Examplefen"
    assert item["schedule"]["times"] == ["09:15"]
    invalid = await client.patch(
        f"/api/v1/prescriptions/{created['id']}/items/{item_id}",
        json={"frequency": "twice_daily"},
        headers=headers,
    )
    assert invalid.status_code == 422
    stopped = await client.patch(
        f"/api/v1/prescriptions/{created['id']}/items/{item_id}",
        json={"active": False},
        headers=headers,
    )
    assert stopped.json()["items"][0]["schedule"]["active"] is False
    today = karachi_today().isoformat()
    doses = await client.get(
        f"/api/v1/doses?profile_id={profile_id}&from_date={today}&to_date={today}", headers=headers
    )
    assert doses.json() == []


async def test_delete_hides_medicine_and_doses(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    created = await create(client, headers, profile_id)
    assert (
        await client.delete(f"/api/v1/prescriptions/{created['id']}", headers=headers)
    ).status_code == 204
    assert (
        await client.get(f"/api/v1/prescriptions/{created['id']}", headers=headers)
    ).status_code == 404
    listing = await client.get(f"/api/v1/prescriptions?profile_id={profile_id}", headers=headers)
    assert listing.json()["total"] == 0


async def test_other_user_is_denied_everywhere(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    headers_a, profile_a = await onboard(client, make_token, user_a)
    headers_b, _ = await onboard(client, make_token, user_b)
    created = await create(client, headers_a, profile_a)
    prescription_id = created["id"]
    item = created["items"][0]  # type: ignore[index]
    today = karachi_today().isoformat()

    denied = [
        await client.get(f"/api/v1/prescriptions?profile_id={profile_a}", headers=headers_b),
        await client.post(
            "/api/v1/prescriptions",
            json={"profile_id": profile_a, "items": [medicine()]},
            headers=headers_b,
        ),
        await client.get(f"/api/v1/prescriptions/{prescription_id}", headers=headers_b),
        await client.patch(
            f"/api/v1/prescriptions/{prescription_id}/items/{item['id']}",
            json={"name": "Hijack"},
            headers=headers_b,
        ),
        await client.delete(f"/api/v1/prescriptions/{prescription_id}", headers=headers_b),
        await client.get(
            f"/api/v1/doses?profile_id={profile_a}&from_date={today}&to_date={today}",
            headers=headers_b,
        ),
    ]
    for response in denied:
        assert response.status_code == 404, response.text
    still = await client.get(f"/api/v1/prescriptions/{prescription_id}", headers=headers_a)
    assert still.json()["items"][0]["name"] == "Samplecillin"


def due_time_today(hour: int) -> str:
    return local_to_utc(karachi_today(), time(hour, 0)).isoformat()


async def test_dose_logging_is_idempotent_and_validated(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    created = await create(
        client,
        headers,
        profile_id,
        medicine(frequency="once_daily", times=["00:00"], duration_days=None),
    )
    schedule_id = created["items"][0]["schedule"]["id"]  # type: ignore[index]
    due = due_time_today(0)
    client_id = str(uuid4())
    payload = {"schedule_id": schedule_id, "due_at": due, "status": "taken", "client_id": client_id}

    first = await client.post("/api/v1/doses/logs", json=payload, headers=headers)
    assert first.status_code == 201
    assert first.json()["result"] == "created"
    again = await client.post("/api/v1/doses/logs", json=payload, headers=headers)
    assert again.json()["result"] == "duplicate"
    other_client = await client.post(
        "/api/v1/doses/logs",
        json={**payload, "client_id": str(uuid4()), "status": "skipped"},
        headers=headers,
    )
    assert other_client.json()["result"] == "duplicate"

    today = karachi_today().isoformat()
    doses = await client.get(
        f"/api/v1/doses?profile_id={profile_id}&from_date={today}&to_date={today}", headers=headers
    )
    assert doses.json()[0]["status"] == "taken"

    wrong_time = await client.post(
        "/api/v1/doses/logs",
        json={**payload, "client_id": str(uuid4()), "due_at": due_time_today(3)},
        headers=headers,
    )
    assert wrong_time.status_code == 422
    assert wrong_time.json()["code"] == "invalid_dose_time"


async def test_future_dose_cannot_be_logged(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    tomorrow = karachi_today() + timedelta(days=2)
    created = await create(
        client,
        headers,
        profile_id,
        medicine(
            frequency="once_daily",
            times=["09:00"],
            duration_days=None,
            start_date=tomorrow.isoformat(),
        ),
    )
    schedule_id = created["items"][0]["schedule"]["id"]  # type: ignore[index]
    from datetime import time

    from app.services.dosing import local_to_utc

    due = local_to_utc(tomorrow, time(9, 0)).isoformat()
    response = await client.post(
        "/api/v1/doses/logs",
        json={
            "schedule_id": schedule_id,
            "due_at": due,
            "status": "taken",
            "client_id": str(uuid4()),
        },
        headers=headers,
    )
    assert response.status_code == 422
    assert response.json()["code"] == "dose_in_future"


async def test_sync_reports_each_entry_and_denies_other_users(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    headers_a, profile_a = await onboard(client, make_token, user_a)
    headers_b, _ = await onboard(client, make_token, user_b)
    created = await create(
        client,
        headers_a,
        profile_a,
        medicine(frequency="once_daily", times=["00:00"], duration_days=None),
    )
    schedule_id = created["items"][0]["schedule"]["id"]  # type: ignore[index]
    entry = {
        "schedule_id": schedule_id,
        "due_at": due_time_today(0),
        "status": "taken",
        "client_id": str(uuid4()),
    }
    foreign = await client.post("/api/v1/doses/sync", json={"logs": [entry]}, headers=headers_b)
    assert foreign.status_code == 200
    assert foreign.json()["results"][0]["result"] == "rejected"
    assert foreign.json()["results"][0]["code"] == "schedule_not_found"

    bad = {**entry, "client_id": str(uuid4()), "due_at": due_time_today(5)}
    mixed = await client.post("/api/v1/doses/sync", json={"logs": [entry, bad]}, headers=headers_a)
    results = mixed.json()["results"]
    assert [item["result"] for item in results] == ["created", "rejected"]
    assert results[1]["code"] == "invalid_dose_time"
    replay = await client.post("/api/v1/doses/sync", json={"logs": [entry]}, headers=headers_a)
    assert replay.json()["results"][0]["result"] == "duplicate"


async def test_dose_range_is_limited(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    response = await client.get(
        f"/api/v1/doses?profile_id={profile_id}&from_date=2026-01-01&to_date=2026-03-01",
        headers=headers,
    )
    assert response.status_code == 422
    assert response.json()["code"] == "invalid_range"


async def test_item_edit_resets_ai_verification(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    session_factory: object,
) -> None:
    from sqlalchemy import update
    from sqlalchemy.ext.asyncio import async_sessionmaker

    from app.models.medicine import Prescription

    headers, profile_id = await onboard(client, make_token, user_a)
    created = await create(client, headers, profile_id)
    assert isinstance(session_factory, async_sessionmaker)
    async with session_factory() as session:
        await session.execute(
            update(Prescription)
            .where(Prescription.id == UUID(str(created["id"])))
            .values(source="ai", verification_status="verified")
        )
        await session.commit()
    item_id = created["items"][0]["id"]  # type: ignore[index]
    response = await client.patch(
        f"/api/v1/prescriptions/{created['id']}/items/{item_id}",
        json={"name": "Renamed"},
        headers=headers,
    )
    assert response.status_code == 200, response.text
    assert response.json()["verification_status"] == "unverified"
    assert response.json()["items"][0]["confirmed_at"] is not None


async def test_refill_estimate_from_quantity(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    created = await create(client, headers, profile_id, medicine(quantity=30))
    item = created["items"][0]  # type: ignore[index]
    assert item["quantity"] == 30
    assert item["refill_estimate_days"] == 15.0
    weekly = await create(
        client,
        headers,
        profile_id,
        medicine(name="Weekly", frequency="weekly", times=["08:00"], weekday=1, quantity=4),
    )
    assert weekly["items"][0]["refill_estimate_days"] == 28.0  # type: ignore[index]
    as_needed = await create(
        client,
        headers,
        profile_id,
        medicine(name="Pain", frequency="as_needed", times=[], quantity=10),
    )
    assert as_needed["items"][0]["refill_estimate_days"] is None  # type: ignore[index]
    no_quantity = await create(client, headers, profile_id, medicine(name="Plain"))
    assert no_quantity["items"][0]["refill_estimate_days"] is None  # type: ignore[index]
    bad = await client.post(
        "/api/v1/prescriptions",
        json={"profile_id": profile_id, "items": [medicine(quantity=0)]},
        headers=headers,
    )
    assert bad.status_code == 422


async def test_submit_review_and_confirm_are_owner_only_and_idempotent(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    other, _ = await onboard(client, make_token, user_b)
    created = await create(client, headers, profile_id)
    assert created["review_requested_at"] is None
    denied = await client.post(
        f"/api/v1/prescriptions/{created['id']}/submit-review", headers=other
    )
    assert denied.status_code == 404
    denied_confirm = await client.post(
        f"/api/v1/prescriptions/{created['id']}/confirm", headers=other
    )
    assert denied_confirm.status_code == 404
    submitted = await client.post(
        f"/api/v1/prescriptions/{created['id']}/submit-review", headers=headers
    )
    assert submitted.status_code == 200, submitted.text
    assert submitted.json()["review_requested_at"] is not None
    assert submitted.json()["verification_status"] == "unverified"
    again = await client.post(
        f"/api/v1/prescriptions/{created['id']}/submit-review", headers=headers
    )
    assert again.json()["review_requested_at"] == submitted.json()["review_requested_at"]
    confirmed = await client.post(f"/api/v1/prescriptions/{created['id']}/confirm", headers=headers)
    assert confirmed.status_code == 200
    assert confirmed.json()["items"][0]["confirmed_at"] is not None
    reconfirmed = await client.post(
        f"/api/v1/prescriptions/{created['id']}/confirm", headers=headers
    )
    assert (
        reconfirmed.json()["items"][0]["confirmed_at"]
        == confirmed.json()["items"][0]["confirmed_at"]
    )


async def test_create_response_includes_duplicate_alerts_and_skips_as_needed_followups(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    session_factory: object,
) -> None:
    from sqlalchemy.ext.asyncio import async_sessionmaker

    from app.models.reference import MedicineRef
    from app.services.duplicates import brand_key

    assert isinstance(session_factory, async_sessionmaker)
    async with session_factory() as session:
        for name in ("Fevrex", "Painoff"):
            session.add(
                MedicineRef(
                    brand_name=name, brand_key=brand_key(name), salt="paracetamol", source="sample"
                )
            )
        await session.commit()
    headers, profile_id = await onboard(client, make_token, user_a)
    created = await create(
        client, headers, profile_id, medicine(name="Fevrex"), medicine(name="Painoff")
    )
    assert created["duplicate_alerts"] == [{"salt": "paracetamol", "names": ["Fevrex", "Painoff"]}]
    as_needed = await create(
        client,
        headers,
        profile_id,
        medicine(name="Pain", frequency="as_needed", times=[]),
    )
    followups = (
        await client.get(f"/api/v1/followups?profile_id={profile_id}", headers=headers)
    ).json()
    assert followups
    assert all(item["prescription_id"] != as_needed["id"] for item in followups)

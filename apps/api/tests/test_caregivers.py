from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from httpx import AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.access import CaregiverAlert, ProfileAccess
from app.models.medicine import DoseSchedule
from app.models.user import User
from app.services.caregiver_alerts import scan_missed_doses
from app.services.dosing import karachi_today
from tests.conftest import TokenFactory
from tests.test_medicines import create, medicine, onboard


async def consent(client: AsyncClient, headers: dict[str, str], kind: str) -> None:
    response = await client.post("/api/v1/consents", json={"type": kind}, headers=headers)
    assert response.status_code == 201, response.text


async def invite(client: AsyncClient, headers: dict[str, str], profile_id: str) -> dict[str, str]:
    response = await client.post(f"/api/v1/profiles/{profile_id}/access", json={}, headers=headers)
    assert response.status_code == 201, response.text
    body: dict[str, str] = response.json()
    return body


async def link(
    client: AsyncClient,
    make_token: TokenFactory,
    owner: UUID,
    caregiver: UUID,
) -> tuple[dict[str, str], str, dict[str, str], str]:
    owner_headers, profile_id = await onboard(client, make_token, owner)
    caregiver_headers, _ = await onboard(client, make_token, caregiver)
    await consent(client, owner_headers, "share_record")
    code = (await invite(client, owner_headers, profile_id))["code"]
    accepted = await client.post(
        "/api/v1/access/accept", json={"code": code}, headers=caregiver_headers
    )
    assert accepted.status_code == 200, accepted.text
    return owner_headers, profile_id, caregiver_headers, accepted.json()["access_id"]


async def test_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/access/shared")).status_code == 401
    assert (await client.get("/api/v1/caregiver/alerts")).status_code == 401
    assert (
        await client.post("/api/v1/access/accept", json={"code": "ABCDEFGH"})
    ).status_code == 401
    assert (await client.post(f"/api/v1/profiles/{uuid4()}/access", json={})).status_code == 401


async def test_invite_needs_share_consent(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    response = await client.post(f"/api/v1/profiles/{profile_id}/access", json={}, headers=headers)
    assert response.status_code == 403
    assert response.json()["code"] == "consent_required"


async def test_grantee_can_read_medicines_and_doses_but_not_write(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    owner, profile_id, caregiver, _ = await link(client, make_token, user_a, user_b)
    await create(client, owner, profile_id)
    listing = await client.get(f"/api/v1/prescriptions?profile_id={profile_id}", headers=caregiver)
    assert listing.status_code == 200
    assert listing.json()["total"] == 1
    today = karachi_today().isoformat()
    doses = await client.get(
        f"/api/v1/doses?profile_id={profile_id}&from_date={today}&to_date={today}",
        headers=caregiver,
    )
    assert doses.status_code == 200
    analytics = await client.get(
        f"/api/v1/analytics/patient?profile_id={profile_id}&days=7", headers=caregiver
    )
    assert analytics.status_code == 200
    write = await client.post(
        "/api/v1/prescriptions",
        json={"profile_id": profile_id, "items": [medicine()]},
        headers=caregiver,
    )
    assert write.status_code == 404
    shared = (await client.get("/api/v1/access/shared", headers=caregiver)).json()
    assert [item["profile_id"] for item in shared] == [profile_id]


async def test_grantee_cannot_reach_other_record_areas(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    _, profile_id, caregiver, _ = await link(client, make_token, user_a, user_b)
    for path in (
        f"/api/v1/profiles/{profile_id}",
        f"/api/v1/documents?profile_id={profile_id}",
        f"/api/v1/vitals?profile_id={profile_id}",
        f"/api/v1/followups?profile_id={profile_id}",
        f"/api/v1/profiles/{profile_id}/access",
    ):
        assert (await client.get(path, headers=caregiver)).status_code == 404, path
    revoke_attempt = await client.delete(f"/api/v1/profiles/{profile_id}", headers=caregiver)
    assert revoke_attempt.status_code == 404


async def test_stranger_cannot_read(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    owner, profile_id = await onboard(client, make_token, user_a)
    stranger, _ = await onboard(client, make_token, user_b)
    await create(client, owner, profile_id)
    response = await client.get(f"/api/v1/prescriptions?profile_id={profile_id}", headers=stranger)
    assert response.status_code == 404
    assert (await client.get("/api/v1/access/shared", headers=stranger)).json() == []


async def test_revoked_access_stops_reading(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    owner, profile_id, caregiver, access_id = await link(client, make_token, user_a, user_b)
    revoked = await client.delete(
        f"/api/v1/profiles/{profile_id}/access/{access_id}", headers=owner
    )
    assert revoked.status_code == 204
    response = await client.get(f"/api/v1/prescriptions?profile_id={profile_id}", headers=caregiver)
    assert response.status_code == 404
    assert (await client.get("/api/v1/access/shared", headers=caregiver)).json() == []


async def test_expired_access_stops_reading(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    _, profile_id, caregiver, _ = await link(client, make_token, user_a, user_b)
    async with session_factory() as session:
        await session.execute(
            update(ProfileAccess).values(expires_at=datetime.now(UTC) - timedelta(minutes=1))
        )
        await session.commit()
    response = await client.get(f"/api/v1/prescriptions?profile_id={profile_id}", headers=caregiver)
    assert response.status_code == 404


async def test_caregiver_can_leave(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    _, profile_id, caregiver, access_id = await link(client, make_token, user_a, user_b)
    assert (
        await client.delete(f"/api/v1/access/shared/{access_id}", headers=caregiver)
    ).status_code == 204
    response = await client.get(f"/api/v1/prescriptions?profile_id={profile_id}", headers=caregiver)
    assert response.status_code == 404


async def test_other_user_cannot_revoke_someone_elses_access(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    _, profile_id, caregiver, access_id = await link(client, make_token, user_a, user_b)
    response = await client.delete(
        f"/api/v1/profiles/{profile_id}/access/{access_id}", headers=caregiver
    )
    assert response.status_code == 404


async def test_code_is_single_use_and_invalid_codes_fail(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    owner, profile_id = await onboard(client, make_token, user_a)
    caregiver, _ = await onboard(client, make_token, user_b)
    await consent(client, owner, "share_record")
    code = (await invite(client, owner, profile_id))["code"]
    first = await client.post("/api/v1/access/accept", json={"code": code}, headers=caregiver)
    assert first.status_code == 200
    second = await client.post("/api/v1/access/accept", json={"code": code}, headers=caregiver)
    assert second.status_code == 404
    wrong = await client.post(
        "/api/v1/access/accept", json={"code": "ZZZZZZZZZZ"}, headers=caregiver
    )
    assert wrong.status_code == 404
    assert wrong.json()["code"] == "invite_invalid"


async def test_cannot_accept_own_invite(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    owner, profile_id = await onboard(client, make_token, user_a)
    await consent(client, owner, "share_record")
    code = (await invite(client, owner, profile_id))["code"]
    response = await client.post("/api/v1/access/accept", json={"code": code}, headers=owner)
    assert response.status_code == 422


async def test_expired_invite_is_rejected(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    owner, profile_id = await onboard(client, make_token, user_a)
    caregiver, _ = await onboard(client, make_token, user_b)
    await consent(client, owner, "share_record")
    code = (await invite(client, owner, profile_id))["code"]
    async with session_factory() as session:
        await session.execute(
            update(ProfileAccess).values(invite_expires_at=datetime.now(UTC) - timedelta(hours=1))
        )
        await session.commit()
    response = await client.post("/api/v1/access/accept", json={"code": code}, headers=caregiver)
    assert response.status_code == 404


async def _due_setup(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
    with_consent: bool,
) -> tuple[dict[str, str], str, dict[str, str], datetime]:
    owner, profile_id, caregiver, _ = await link(client, make_token, user_a, user_b)
    if with_consent:
        await consent(client, owner, "caregiver_alerts")
    await create(client, owner, profile_id, medicine(frequency="once_daily", times=["08:00"]))
    now = datetime.now(UTC)
    due = now - timedelta(hours=1, minutes=30)
    local = due + timedelta(hours=5)
    async with session_factory() as session:
        await session.execute(
            update(DoseSchedule).values(
                times=[local.strftime("%H:%M")], start_date=local.date() - timedelta(days=1)
            )
        )
        await session.commit()
    return owner, profile_id, caregiver, now


async def test_missed_dose_alert_created_with_consent(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    _, _, caregiver, now = await _due_setup(
        client, make_token, session_factory, user_a, user_b, True
    )
    async with session_factory() as session:
        owner_row = (await session.execute(select(User).where(User.id == user_a))).scalar_one()
        owner_row.last_synced_at = now
        await session.commit()
    async with session_factory() as session:
        created = await scan_missed_doses(session, now, 60)
    assert created == 1
    alerts = (await client.get("/api/v1/caregiver/alerts", headers=caregiver)).json()
    assert len(alerts) == 1
    assert alerts[0]["kind"] == "missed"
    assert alerts[0]["medicine_name"] == "Samplecillin"
    assert alerts[0]["resolved"] is False
    async with session_factory() as session:
        again = await scan_missed_doses(session, now, 60)
    assert again == 0


async def test_unsynced_phone_is_reported_as_not_synced(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    _, _, caregiver, now = await _due_setup(
        client, make_token, session_factory, user_a, user_b, True
    )
    async with session_factory() as session:
        await scan_missed_doses(session, now, 60)
    alerts = (await client.get("/api/v1/caregiver/alerts", headers=caregiver)).json()
    assert [item["kind"] for item in alerts] == ["not_synced"]


async def test_no_alert_without_owner_consent(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    _, _, caregiver, now = await _due_setup(
        client, make_token, session_factory, user_a, user_b, False
    )
    async with session_factory() as session:
        assert await scan_missed_doses(session, now, 60) == 0
    assert (await client.get("/api/v1/caregiver/alerts", headers=caregiver)).json() == []


async def test_no_alert_before_delay(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    owner, _, _, now = await _due_setup(client, make_token, session_factory, user_a, user_b, True)
    updated = await client.patch(
        "/api/v1/me", json={"caregiver_alert_delay_minutes": 180}, headers=owner
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["caregiver_alert_delay_minutes"] == 180
    async with session_factory() as session:
        assert await scan_missed_doses(session, now, 60) == 0


async def test_taken_dose_creates_no_alert_and_owner_cannot_read_alerts(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    owner, profile_id, caregiver, now = await _due_setup(
        client, make_token, session_factory, user_a, user_b, True
    )
    start = (karachi_today() - timedelta(days=1)).isoformat()
    end = karachi_today().isoformat()
    due = (
        await client.get(
            f"/api/v1/doses?profile_id={profile_id}&from_date={start}&to_date={end}",
            headers=owner,
        )
    ).json()
    target = [dose for dose in due if dose["status"] in ("due", "missed")]
    for dose in target:
        logged = await client.post(
            "/api/v1/doses/logs",
            json={
                "schedule_id": dose["schedule_id"],
                "due_at": dose["due_at"],
                "status": "taken",
                "client_id": str(uuid4()),
            },
            headers=owner,
        )
        assert logged.status_code == 201, logged.text
    async with session_factory() as session:
        assert await scan_missed_doses(session, now, 60) == 0
    assert (await client.get("/api/v1/caregiver/alerts", headers=owner)).json() == []
    assert (await client.get("/api/v1/caregiver/alerts", headers=caregiver)).json() == []


async def test_alert_marked_resolved_when_dose_synced_later(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    owner, _profile_id, caregiver, now = await _due_setup(
        client, make_token, session_factory, user_a, user_b, True
    )
    async with session_factory() as session:
        await scan_missed_doses(session, now, 60)
        alert = (await session.execute(select(CaregiverAlert))).scalar_one()
        schedule_id, due_at = alert.schedule_id, alert.due_at
    logged = await client.post(
        "/api/v1/doses/sync",
        json={
            "logs": [
                {
                    "schedule_id": str(schedule_id),
                    "due_at": due_at.replace(tzinfo=UTC).isoformat(),
                    "status": "taken",
                    "client_id": str(uuid4()),
                }
            ]
        },
        headers=owner,
    )
    assert logged.json()["results"][0]["result"] == "created"
    alerts = (await client.get("/api/v1/caregiver/alerts", headers=caregiver)).json()
    assert alerts[0]["resolved"] is True
    assert (
        await client.post("/api/v1/caregiver/alerts/seen", headers=caregiver)
    ).status_code == 204
    again = (await client.get("/api/v1/caregiver/alerts", headers=caregiver)).json()
    assert again[0]["seen"] is True


async def test_sync_records_last_synced_time(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
) -> None:
    headers, _ = await onboard(client, make_token, user_a)
    assert (
        await client.post("/api/v1/doses/sync", json={"logs": []}, headers=headers)
    ).status_code == 200
    async with session_factory() as session:
        row = (await session.execute(select(User).where(User.id == user_a))).scalar_one()
        assert row.last_synced_at is not None


async def test_caregiver_delay_validation_and_default(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, _ = await onboard(client, make_token, user_a)
    me = (await client.get("/api/v1/me", headers=headers)).json()
    assert me["caregiver_alert_delay_minutes"] == 60
    for value in (4, 1441):
        response = await client.patch(
            "/api/v1/me", json={"caregiver_alert_delay_minutes": value}, headers=headers
        )
        assert response.status_code == 422
    ok = await client.patch(
        "/api/v1/me", json={"caregiver_alert_delay_minutes": 1440}, headers=headers
    )
    assert ok.json()["caregiver_alert_delay_minutes"] == 1440


async def test_manage_scope_grantee_can_log_doses_view_cannot(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    owner, profile_id = await onboard(client, make_token, user_a)
    manager, _ = await onboard(client, make_token, user_b)
    viewer, _ = await onboard(client, make_token, uuid4())
    await consent(client, owner, "share_record")
    for headers, scope in ((manager, "manage"), (viewer, "view")):
        invited = await client.post(
            f"/api/v1/profiles/{profile_id}/access", json={"scope": scope}, headers=owner
        )
        assert invited.status_code == 201, invited.text
        assert invited.json()["scope"] == scope
        accepted = await client.post(
            "/api/v1/access/accept", json={"code": invited.json()["code"]}, headers=headers
        )
        assert accepted.status_code == 200, accepted.text
        assert accepted.json()["scope"] == scope
    shared = (await client.get("/api/v1/access/shared", headers=manager)).json()
    assert shared[0]["scope"] == "manage"
    await create(client, owner, profile_id, medicine(frequency="once_daily", times=["08:00"]))
    start = (karachi_today() - timedelta(days=1)).isoformat()
    end = karachi_today().isoformat()
    doses = (
        await client.get(
            f"/api/v1/doses?profile_id={profile_id}&from_date={start}&to_date={end}",
            headers=owner,
        )
    ).json()
    target = next(dose for dose in doses if dose["status"] in ("due", "missed"))
    payload = {
        "schedule_id": target["schedule_id"],
        "due_at": target["due_at"],
        "status": "taken",
        "client_id": str(uuid4()),
    }
    denied = await client.post("/api/v1/doses/logs", json=payload, headers=viewer)
    assert denied.status_code == 404
    allowed = await client.post("/api/v1/doses/logs", json=payload, headers=manager)
    assert allowed.status_code == 201, allowed.text
    assert allowed.json()["result"] == "created"


async def test_access_and_alert_reads_are_audited(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    from app.models.audit import AuditLog

    owner, profile_id, caregiver, _ = await link(client, make_token, user_a, user_b)
    await client.get(f"/api/v1/profiles/{profile_id}/access", headers=owner)
    await client.get("/api/v1/access/shared", headers=caregiver)
    await client.get("/api/v1/caregiver/alerts", headers=caregiver)
    await client.post("/api/v1/caregiver/alerts/seen", headers=caregiver)
    await client.get("/api/v1/consents", headers=owner)
    async with session_factory() as session:
        actions = set((await session.execute(select(AuditLog.action))).scalars().all())
    assert {
        "access.list",
        "access.shared_list",
        "caregiver.alerts_list",
        "caregiver.alerts_seen",
        "consent.list",
    } <= actions

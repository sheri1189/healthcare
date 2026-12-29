from collections.abc import Iterator
from datetime import timedelta
from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.config import get_settings
from app.models.user import User
from app.services.dosing import karachi_today
from tests.conftest import TokenFactory
from tests.test_clinic import make_admin
from tests.test_medicines import onboard

DONOR_PHONE = "+920000000001"
REQUESTER_PHONE = "+920000000002"


@pytest.fixture(autouse=True)
def donor_settings(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    monkeypatch.setenv("DONOR_INTERVAL_DAYS", "90")
    monkeypatch.setenv("PUSH_ENABLED", "false")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


async def set_phone(
    session_factory: async_sessionmaker[AsyncSession], user_id: UUID, phone: str
) -> None:
    async with session_factory() as session:
        user = await session.get(User, user_id)
        assert user is not None
        user.phone = phone
        await session.commit()


async def register_donor(
    client: AsyncClient,
    headers: dict[str, str],
    *,
    blood_group: str = "O+",
    city: str = "Lahore",
    days_since_donation: int | None = None,
    available: bool = True,
) -> dict[str, object]:
    last_donated_on = None
    if days_since_donation is not None:
        last_donated_on = (karachi_today() - timedelta(days=days_since_donation)).isoformat()
    response = await client.put(
        "/api/v1/donors/me",
        json={
            "blood_group": blood_group,
            "city": city,
            "last_donated_on": last_donated_on,
            "available": available,
        },
        headers=headers,
    )
    assert response.status_code == 200, response.text
    body: dict[str, object] = response.json()
    return body


async def test_donor_me_crud_and_unauthenticated_denied(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    assert (await client.get("/api/v1/donors/search")).status_code == 401
    headers, _ = await onboard(client, make_token, user_a)
    assert (await client.get("/api/v1/donors/me", headers=headers)).status_code == 404
    created = await register_donor(client, headers)
    assert created["user_id"] == str(user_a)
    updated = await register_donor(client, headers, city="Karachi", available=False)
    assert updated["city"] == "Karachi"
    assert updated["available"] is False
    fetched = await client.get("/api/v1/donors/me", headers=headers)
    assert fetched.status_code == 200, fetched.text
    assert fetched.json()["city"] == "Karachi"
    deleted = await client.delete("/api/v1/donors/me", headers=headers)
    assert deleted.status_code == 204, deleted.text
    assert (await client.get("/api/v1/donors/me", headers=headers)).status_code == 404


async def test_search_hides_phone_and_filters_interval_self_and_unavailable(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    requester, _ = await onboard(client, make_token, user_a)
    await register_donor(client, requester, days_since_donation=365)
    old_donor, _ = await onboard(client, make_token, user_b)
    await register_donor(client, old_donor, days_since_donation=120)
    await set_phone(session_factory, user_b, DONOR_PHONE)
    recent_id = uuid4()
    recent_donor, _ = await onboard(client, make_token, recent_id)
    await register_donor(client, recent_donor, days_since_donation=10)
    unavailable_id = uuid4()
    unavailable_donor, _ = await onboard(client, make_token, unavailable_id)
    await register_donor(client, unavailable_donor, days_since_donation=365, available=False)
    never_donated_id = uuid4()
    never_donated, _ = await onboard(client, make_token, never_donated_id)
    await register_donor(client, never_donated, blood_group="A+")

    response = await client.get(
        "/api/v1/donors/search?blood_group=O%2B&city=lahore", headers=requester
    )
    assert response.status_code == 200, response.text
    assert DONOR_PHONE not in response.text
    results = response.json()
    assert [row["user_id"] for row in results] == [str(user_b)]
    assert set(results[0]) == {"user_id", "blood_group", "city", "last_donated_on", "available"}

    all_groups = await client.get("/api/v1/donors/search?city=Lahore", headers=requester)
    assert {row["user_id"] for row in all_groups.json()} == {str(user_b), str(never_donated_id)}


async def test_blood_request_phone_revealed_only_after_accept(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    requester, _ = await onboard(client, make_token, user_a)
    donor, _ = await onboard(client, make_token, user_b)
    await register_donor(client, donor, days_since_donation=120)
    await set_phone(session_factory, user_b, DONOR_PHONE)
    await set_phone(session_factory, user_a, REQUESTER_PHONE)

    self_request = await client.post(
        "/api/v1/blood-requests",
        json={
            "donor_id": str(user_a),
            "blood_group": "O+",
            "city": "Lahore",
            "hospital": "Demo Hospital",
        },
        headers=requester,
    )
    assert self_request.status_code == 422, self_request.text

    created = await client.post(
        "/api/v1/blood-requests",
        json={
            "donor_id": str(user_b),
            "blood_group": "O+",
            "city": "Lahore",
            "hospital": "Demo Hospital",
        },
        headers=requester,
    )
    assert created.status_code == 201, created.text
    assert created.json()["status"] == "pending"
    assert created.json()["donor_phone"] is None
    assert DONOR_PHONE not in created.text
    request_id = created.json()["id"]

    mine = await client.get("/api/v1/blood-requests/mine", headers=requester)
    assert mine.json()[0]["donor_phone"] is None
    incoming = await client.get("/api/v1/blood-requests/incoming", headers=donor)
    assert incoming.status_code == 200, incoming.text
    assert incoming.json()[0]["hospital"] == "Demo Hospital"
    assert incoming.json()[0]["donor_phone"] is None
    assert REQUESTER_PHONE not in incoming.text

    stranger, _ = await onboard(client, make_token, uuid4())
    denied = await client.patch(
        f"/api/v1/blood-requests/{request_id}", json={"status": "accepted"}, headers=stranger
    )
    assert denied.status_code == 403, denied.text
    requester_accept = await client.patch(
        f"/api/v1/blood-requests/{request_id}", json={"status": "accepted"}, headers=requester
    )
    assert requester_accept.status_code == 403, requester_accept.text
    premature_fulfilled = await client.patch(
        f"/api/v1/blood-requests/{request_id}", json={"status": "fulfilled"}, headers=donor
    )
    assert premature_fulfilled.status_code == 403, premature_fulfilled.text

    accepted = await client.patch(
        f"/api/v1/blood-requests/{request_id}", json={"status": "accepted"}, headers=donor
    )
    assert accepted.status_code == 200, accepted.text
    mine = await client.get("/api/v1/blood-requests/mine", headers=requester)
    assert mine.json()[0]["donor_phone"] == DONOR_PHONE

    decline_after_accept = await client.patch(
        f"/api/v1/blood-requests/{request_id}", json={"status": "declined"}, headers=donor
    )
    assert decline_after_accept.status_code == 409, decline_after_accept.text
    fulfilled = await client.patch(
        f"/api/v1/blood-requests/{request_id}", json={"status": "fulfilled"}, headers=requester
    )
    assert fulfilled.status_code == 200, fulfilled.text
    mine = await client.get("/api/v1/blood-requests/mine", headers=requester)
    assert mine.json()[0]["status"] == "fulfilled"
    assert mine.json()[0]["donor_phone"] == DONOR_PHONE


async def test_block_excludes_search_and_request_and_report(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    requester, _ = await onboard(client, make_token, user_a)
    donor, _ = await onboard(client, make_token, user_b)
    await register_donor(client, donor, days_since_donation=120)

    blocked = await client.post(f"/api/v1/donors/{user_b}/block", headers=requester)
    assert blocked.status_code == 200, blocked.text
    again = await client.post(f"/api/v1/donors/{user_b}/block", headers=requester)
    assert again.status_code == 200, again.text
    assert again.json()["id"] == blocked.json()["id"]

    search = await client.get("/api/v1/donors/search?blood_group=O%2B", headers=requester)
    assert search.json() == []
    denied_request = await client.post(
        "/api/v1/blood-requests",
        json={
            "donor_id": str(user_b),
            "blood_group": "O+",
            "city": "Lahore",
            "hospital": "Demo Hospital",
        },
        headers=requester,
    )
    assert denied_request.status_code == 403, denied_request.text

    other_id = uuid4()
    other, _ = await onboard(client, make_token, other_id)
    donor_blocks_other = await client.post(f"/api/v1/donors/{other_id}/block", headers=donor)
    assert donor_blocks_other.status_code == 200, donor_blocks_other.text
    other_search = await client.get("/api/v1/donors/search?blood_group=O%2B", headers=other)
    assert other_search.json() == []
    other_request = await client.post(
        "/api/v1/blood-requests",
        json={
            "donor_id": str(user_b),
            "blood_group": "O+",
            "city": "Lahore",
            "hospital": "Demo Hospital",
        },
        headers=other,
    )
    assert other_request.status_code == 403, other_request.text

    report = await client.post(
        f"/api/v1/donors/{user_b}/report", json={"reason": "Spam"}, headers=requester
    )
    assert report.status_code == 201, report.text
    assert report.json()["status"] == "open"


def aid_payload(**overrides: object) -> dict[str, object]:
    body: dict[str, object] = {
        "name": "Demo Aid Program",
        "city": "Lahore",
        "eligibility": "Low income patients",
        "documents": "CNIC",
        "contact": "Demo desk",
        "source_url": "https://example.test/aid",
        "verified_on": karachi_today().isoformat(),
    }
    body.update(overrides)
    return body


async def test_aid_admin_only_source_required_and_search(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    patient, _ = await onboard(client, make_token, user_a)
    admin = await make_admin(client, make_token, session_factory, user_b)

    denied = await client.post("/api/v1/admin/aid", json=aid_payload(), headers=patient)
    assert denied.status_code == 403, denied.text
    missing_source = aid_payload()
    del missing_source["source_url"]
    invalid = await client.post("/api/v1/admin/aid", json=missing_source, headers=admin)
    assert invalid.status_code == 422, invalid.text
    missing_verified = aid_payload()
    del missing_verified["verified_on"]
    invalid = await client.post("/api/v1/admin/aid", json=missing_verified, headers=admin)
    assert invalid.status_code == 422, invalid.text

    created = await client.post("/api/v1/admin/aid", json=aid_payload(), headers=admin)
    assert created.status_code == 201, created.text
    aid_id = created.json()["id"]

    found = await client.get("/api/v1/aid?q=low%20income&city=lahore", headers=patient)
    assert [row["id"] for row in found.json()] == [aid_id]
    wrong_city = await client.get("/api/v1/aid?city=Karachi", headers=patient)
    assert wrong_city.json() == []

    denied_patch = await client.patch(
        f"/api/v1/admin/aid/{aid_id}", json={"name": "Renamed"}, headers=patient
    )
    assert denied_patch.status_code == 403, denied_patch.text
    patched = await client.patch(
        f"/api/v1/admin/aid/{aid_id}", json={"name": "Renamed Program"}, headers=admin
    )
    assert patched.status_code == 200, patched.text
    assert patched.json()["name"] == "Renamed Program"
    assert patched.json()["source_url"] == "https://example.test/aid"

    denied_delete = await client.delete(f"/api/v1/admin/aid/{aid_id}", headers=patient)
    assert denied_delete.status_code == 403, denied_delete.text
    deleted = await client.delete(f"/api/v1/admin/aid/{aid_id}", headers=admin)
    assert deleted.status_code == 204, deleted.text
    after = await client.get("/api/v1/aid", headers=patient)
    assert after.json() == []


async def test_admin_overview_denied_and_counts(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
    user_b: UUID,
) -> None:
    patient, _ = await onboard(client, make_token, user_a)
    admin = await make_admin(client, make_token, session_factory, user_b)
    await register_donor(client, patient, days_since_donation=120)
    created = await client.post("/api/v1/admin/aid", json=aid_payload(), headers=admin)
    assert created.status_code == 201, created.text

    denied = await client.get("/api/v1/admin/overview", headers=patient)
    assert denied.status_code == 403, denied.text
    unauthenticated = await client.get("/api/v1/admin/overview")
    assert unauthenticated.status_code == 401, unauthenticated.text

    overview = await client.get("/api/v1/admin/overview", headers=admin)
    assert overview.status_code == 200, overview.text
    body = overview.json()
    assert set(body) == {
        "users",
        "professionals_pending",
        "clinics",
        "prescriptions_unverified_review_requested",
        "drug_alerts",
        "alert_reports_open",
        "donors_available",
        "aid_programs",
    }
    assert body["users"] == 2
    assert body["donors_available"] == 1
    assert body["aid_programs"] == 1


async def test_blood_request_interval_duplicate_and_fulfilled_requester_only(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    donor_id, requester_id = uuid4(), uuid4()
    donor_headers, _ = await onboard(client, make_token, donor_id)
    requester, _ = await onboard(client, make_token, requester_id)
    await register_donor(client, donor_headers, days_since_donation=10)
    payload = {
        "donor_id": str(donor_id),
        "blood_group": "O+",
        "city": "Lahore",
        "hospital": "Sample Hospital",
    }
    recent = await client.post("/api/v1/blood-requests", json=payload, headers=requester)
    assert recent.status_code == 409, recent.text
    assert recent.json()["code"] == "donor_not_eligible"
    await register_donor(client, donor_headers, days_since_donation=120)
    created = await client.post("/api/v1/blood-requests", json=payload, headers=requester)
    assert created.status_code == 201, created.text
    duplicate = await client.post("/api/v1/blood-requests", json=payload, headers=requester)
    assert duplicate.status_code == 409, duplicate.text
    assert duplicate.json()["code"] == "duplicate_request"
    request_id = created.json()["id"]
    accepted = await client.patch(
        f"/api/v1/blood-requests/{request_id}", json={"status": "accepted"}, headers=donor_headers
    )
    assert accepted.status_code == 200, accepted.text
    donor_fulfill = await client.patch(
        f"/api/v1/blood-requests/{request_id}", json={"status": "fulfilled"}, headers=donor_headers
    )
    assert donor_fulfill.status_code == 403, donor_fulfill.text
    fulfilled = await client.patch(
        f"/api/v1/blood-requests/{request_id}", json={"status": "fulfilled"}, headers=requester
    )
    assert fulfilled.status_code == 200, fulfilled.text
    mine = await client.get("/api/v1/blood-requests/mine?page=1&limit=1", headers=requester)
    assert mine.headers["x-total-count"] == "1"
    incoming = await client.get("/api/v1/blood-requests/incoming", headers=donor_headers)
    assert incoming.headers["x-total-count"] == "1"


async def test_blocks_list_unblock_and_admin_donor_reports(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    user_id, other_id = uuid4(), uuid4()
    headers, _ = await onboard(client, make_token, user_id)
    other, _ = await onboard(client, make_token, other_id)
    blocked = await client.post(f"/api/v1/donors/{other_id}/block", headers=headers)
    assert blocked.status_code == 200, blocked.text
    blocks = await client.get("/api/v1/donors/blocks", headers=headers)
    assert blocks.headers["x-total-count"] == "1"
    assert blocks.json()[0]["blocked_id"] == str(other_id)
    report = await client.post(
        f"/api/v1/donors/{other_id}/report", json={"reason": "Spam"}, headers=headers
    )
    assert report.status_code == 201, report.text
    denied = await client.get("/api/v1/admin/donor-reports", headers=other)
    assert denied.status_code == 403, denied.text
    listed = await client.get("/api/v1/admin/donor-reports?status=open", headers=admin)
    assert listed.status_code == 200, listed.text
    assert listed.headers["x-total-count"] == "1"
    updated = await client.patch(
        f"/api/v1/admin/donor-reports/{report.json()['id']}",
        json={"status": "resolved"},
        headers=admin,
    )
    assert updated.status_code == 200, updated.text
    assert updated.json()["status"] == "resolved"
    unblocked = await client.delete(f"/api/v1/donors/{other_id}/block", headers=headers)
    assert unblocked.status_code == 204, unblocked.text
    assert (await client.get("/api/v1/donors/blocks", headers=headers)).json() == []
    missing = await client.delete(f"/api/v1/donors/{other_id}/block", headers=headers)
    assert missing.status_code == 404, missing.text


async def test_future_dates_and_bad_source_url_rejected(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    headers, _ = await onboard(client, make_token, uuid4())
    future = (karachi_today() + timedelta(days=1)).isoformat()
    donor = await client.put(
        "/api/v1/donors/me",
        json={"blood_group": "O+", "city": "Lahore", "last_donated_on": future},
        headers=headers,
    )
    assert donor.status_code == 422, donor.text
    aid_payload = {
        "name": "Sample Aid",
        "city": "Lahore",
        "eligibility": "Sample",
        "documents": "CNIC",
        "contact": "Sample",
        "source_url": "not-a-url",
        "verified_on": karachi_today().isoformat(),
    }
    bad_url = await client.post("/api/v1/admin/aid", json=aid_payload, headers=admin)
    assert bad_url.status_code == 422, bad_url.text
    future_aid = await client.post(
        "/api/v1/admin/aid",
        json={**aid_payload, "source_url": "https://example.test/aid", "verified_on": future},
        headers=admin,
    )
    assert future_aid.status_code == 422, future_aid.text
    created = await client.post(
        "/api/v1/admin/aid",
        json={**aid_payload, "source_url": "https://example.test/aid"},
        headers=admin,
    )
    assert created.status_code == 201, created.text
    admin_list = await client.get("/api/v1/admin/aid?page=1&limit=1", headers=admin)
    assert admin_list.headers["x-total-count"] == "1"
    public = await client.get("/api/v1/aid?page=1&limit=1", headers=headers)
    assert public.headers["x-total-count"] == "1"
    search = await client.get("/api/v1/donors/search?page=1&limit=1", headers=headers)
    assert "x-total-count" in search.headers


async def test_admin_medicines_crud_and_export_blocks_reports(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    user_id, other_id = uuid4(), uuid4()
    headers, _ = await onboard(client, make_token, user_id)
    await onboard(client, make_token, other_id)
    payload = {
        "brand_name": "Samplecillin",
        "salt": "samplesalt",
        "strength": "500 mg",
        "form": "tablet",
        "source": "Sample Registry 2026",
        "verified_on": karachi_today().isoformat(),
    }
    denied = await client.post("/api/v1/admin/medicines", json=payload, headers=headers)
    assert denied.status_code == 403, denied.text
    sample_source = await client.post(
        "/api/v1/admin/medicines", json={**payload, "source": "sample"}, headers=admin
    )
    assert sample_source.status_code == 422, sample_source.text
    missing_source = await client.post(
        "/api/v1/admin/medicines",
        json={key: value for key, value in payload.items() if key != "source"},
        headers=admin,
    )
    assert missing_source.status_code == 422, missing_source.text
    future = await client.post(
        "/api/v1/admin/medicines",
        json={**payload, "verified_on": (karachi_today() + timedelta(days=1)).isoformat()},
        headers=admin,
    )
    assert future.status_code == 422, future.text
    created = await client.post("/api/v1/admin/medicines", json=payload, headers=admin)
    assert created.status_code == 201, created.text
    assert created.json()["source"] == "curated"
    assert created.json()["source_name"] == "Sample Registry 2026"
    duplicate = await client.post("/api/v1/admin/medicines", json=payload, headers=admin)
    assert duplicate.status_code == 409, duplicate.text
    listed = await client.get("/api/v1/admin/medicines?q=sample&page=1&limit=1", headers=admin)
    assert listed.headers["x-total-count"] == "1"
    medicine_id = created.json()["id"]
    patched = await client.patch(
        f"/api/v1/admin/medicines/{medicine_id}",
        json={"salt": "updatedsalt", "source": "Updated Registry"},
        headers=admin,
    )
    assert patched.status_code == 200, patched.text
    assert patched.json()["salt"] == "updatedsalt"
    assert patched.json()["source_name"] == "Updated Registry"
    bad_patch = await client.patch(
        f"/api/v1/admin/medicines/{medicine_id}", json={"source": "sample"}, headers=admin
    )
    assert bad_patch.status_code == 422, bad_patch.text
    await client.post(f"/api/v1/donors/{other_id}/block", headers=headers)
    await client.post(f"/api/v1/donors/{other_id}/report", json={"reason": "Spam"}, headers=headers)
    exported = await client.get("/api/v1/me/export", headers=headers)
    assert exported.status_code == 200, exported.text
    assert exported.json()["donor_blocks"][0]["blocked_id"] == str(other_id)
    assert exported.json()["donor_reports"][0]["reported_id"] == str(other_id)
    assert exported.json()["donor_reports"][0]["reason"] == "Spam"
    deleted = await client.delete(f"/api/v1/admin/medicines/{medicine_id}", headers=admin)
    assert deleted.status_code == 204, deleted.text
    assert (await client.get("/api/v1/admin/medicines", headers=admin)).json() == []


def test_blood_request_rate_limiter_blocks_after_limit() -> None:
    from uuid import uuid4 as new_uuid

    import pytest as pytest_module

    from app.core.errors import ApiError
    from app.core.ratelimit import blood_request_limiter

    user_id = new_uuid()
    for _ in range(10):
        blood_request_limiter.check(user_id)
    with pytest_module.raises(ApiError) as caught:
        blood_request_limiter.check(user_id)
    assert caught.value.status_code == 429

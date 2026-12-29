from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.medicine import Prescription
from tests.conftest import TokenFactory
from tests.test_clinic import make_admin, make_professional
from tests.test_medicines import create, medicine, onboard


async def queued_prescription(
    client: AsyncClient, headers: dict[str, str], profile_id: str
) -> dict[str, object]:
    created = await create(client, headers, profile_id, medicine())
    submitted = await client.post(
        f"/api/v1/prescriptions/{created['id']}/submit-review", headers=headers
    )
    assert submitted.status_code == 200, submitted.text
    body: dict[str, object] = submitted.json()
    return body


async def make_pharmacist(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    admin: dict[str, str],
) -> dict[str, str]:
    headers, _, _ = await make_professional(
        client, make_token, session_factory, admin, uuid4(), type_="pharmacist"
    )
    return headers


async def test_non_pharmacist_and_pending_pharmacist_cannot_read_queue(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    patient, _ = await onboard(client, make_token, uuid4())
    doctor, _, _ = await make_professional(
        client, make_token, session_factory, admin, uuid4(), type_="doctor"
    )
    pending, _, _ = await make_professional(
        client,
        make_token,
        session_factory,
        admin,
        uuid4(),
        type_="pharmacist",
        approve=False,
    )
    for headers in (patient, doctor, pending):
        queue = await client.get("/api/v1/pharmacist/queue", headers=headers)
        assert queue.status_code == 403, queue.text
        history = await client.get("/api/v1/pharmacist/history", headers=headers)
        assert history.status_code == 403, history.text
        analytics = await client.get("/api/v1/analytics/pharmacist", headers=headers)
        assert analytics.status_code == 403, analytics.text
        review = await client.post(
            "/api/v1/pharmacist/reviews",
            json={"prescription_id": str(uuid4()), "decision": "approve"},
            headers=headers,
        )
        assert review.status_code == 403, review.text
    assert (await client.get("/api/v1/pharmacist/queue")).status_code == 401


async def test_queue_hides_patient_identity_and_is_oldest_first(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    pharmacist = await make_pharmacist(client, make_token, session_factory, admin)
    empty = await client.get("/api/v1/analytics/pharmacist", headers=pharmacist)
    assert empty.status_code == 200, empty.text
    assert empty.json()["queue_size"] == 0
    assert empty.json()["oldest_waiting_minutes"] is None
    assert len(empty.json()["reviews_per_day"]) == 14
    patient, profile_id = await onboard(client, make_token, uuid4())
    first = await queued_prescription(client, patient, profile_id)
    second = await queued_prescription(client, patient, profile_id)
    now = datetime.now(UTC)
    async with session_factory() as session:
        first_row = await session.get(Prescription, UUID(str(first["id"])))
        second_row = await session.get(Prescription, UUID(str(second["id"])))
        assert first_row is not None and second_row is not None
        first_row.review_requested_at = now - timedelta(minutes=5)
        second_row.review_requested_at = now - timedelta(minutes=90)
        await session.commit()
    queue = await client.get("/api/v1/pharmacist/queue", headers=pharmacist)
    assert queue.status_code == 200, queue.text
    entries = queue.json()
    assert [entry["prescription_id"] for entry in entries] == [second["id"], first["id"]]
    for entry in entries:
        assert "profile_id" not in entry
        assert "owner" not in entry
        assert "owner_user_id" not in entry
        assert "name" not in entry
        assert entry["document_id"] is None
        assert entry["document_image_url"] is None
        assert entry["image_url"] is None
        assert entry["review_requested_at"] is not None
        assert entry["items"][0]["name"] == "Samplecillin"
    assert profile_id not in queue.text
    analytics = await client.get("/api/v1/analytics/pharmacist", headers=pharmacist)
    assert analytics.json()["queue_size"] == 2
    assert analytics.json()["oldest_waiting_minutes"] >= 89


async def test_approve_verifies_clears_queue_and_appears_in_history(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    pharmacist = await make_pharmacist(client, make_token, session_factory, admin)
    patient, profile_id = await onboard(client, make_token, uuid4())
    queued = await queued_prescription(client, patient, profile_id)
    approved = await client.post(
        "/api/v1/pharmacist/reviews",
        json={"prescription_id": queued["id"], "decision": "approve"},
        headers=pharmacist,
    )
    assert approved.status_code == 201, approved.text
    assert approved.json()["decision"] == "approve"
    assert approved.json()["changes"] == []
    read = await client.get(f"/api/v1/prescriptions/{queued['id']}", headers=patient)
    assert read.json()["verification_status"] == "verified"
    assert read.json()["review_requested_at"] is None
    queue = await client.get("/api/v1/pharmacist/queue", headers=pharmacist)
    assert queue.json() == []
    history = await client.get("/api/v1/pharmacist/history", headers=pharmacist)
    assert [entry["prescription_id"] for entry in history.json()] == [queued["id"]]
    assert history.json()[0]["decision"] == "approve"
    analytics = await client.get("/api/v1/analytics/pharmacist", headers=pharmacist)
    assert analytics.json()["verified_today"] == 1
    assert analytics.json()["reviews_per_day"][-1]["count"] == 1
    again = await client.post(
        "/api/v1/pharmacist/reviews",
        json={"prescription_id": queued["id"], "decision": "approve"},
        headers=pharmacist,
    )
    assert again.status_code == 409


async def test_correct_applies_changes_and_unknown_item_is_rejected(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    pharmacist = await make_pharmacist(client, make_token, session_factory, admin)
    patient, profile_id = await onboard(client, make_token, uuid4())
    queued = await queued_prescription(client, patient, profile_id)
    item_id = queued["items"][0]["id"]  # type: ignore[index]
    unknown = await client.post(
        "/api/v1/pharmacist/reviews",
        json={
            "prescription_id": queued["id"],
            "decision": "correct",
            "changes": [{"item_id": str(uuid4()), "name": "Othercillin"}],
        },
        headers=pharmacist,
    )
    assert unknown.status_code == 422, unknown.text
    still_queued = await client.get("/api/v1/pharmacist/queue", headers=pharmacist)
    assert [entry["prescription_id"] for entry in still_queued.json()] == [queued["id"]]
    corrected = await client.post(
        "/api/v1/pharmacist/reviews",
        json={
            "prescription_id": queued["id"],
            "decision": "correct",
            "changes": [
                {
                    "item_id": item_id,
                    "name": "Correctedcillin",
                    "strength": "250 mg",
                    "timing": "before_food",
                    "duration_days": 7,
                }
            ],
            "note": "Checked against the document",
        },
        headers=pharmacist,
    )
    assert corrected.status_code == 201, corrected.text
    assert corrected.json()["changes"][0]["after"]["name"] == "Correctedcillin"
    assert corrected.json()["changes"][0]["before"]["name"] == "Samplecillin"
    read = await client.get(f"/api/v1/prescriptions/{queued['id']}", headers=patient)
    assert read.json()["verification_status"] == "verified"
    assert read.json()["review_requested_at"] is None
    item = read.json()["items"][0]
    assert item["name"] == "Correctedcillin"
    assert item["strength"] == "250 mg"
    assert item["timing"] == "before_food"
    assert item["duration_days"] == 7


async def test_unreadable_clears_request_and_stays_unverified(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    pharmacist = await make_pharmacist(client, make_token, session_factory, admin)
    patient, profile_id = await onboard(client, make_token, uuid4())
    queued = await queued_prescription(client, patient, profile_id)
    missing = await client.post(
        "/api/v1/pharmacist/reviews",
        json={"prescription_id": str(uuid4()), "decision": "unreadable"},
        headers=pharmacist,
    )
    assert missing.status_code == 404
    reviewed = await client.post(
        "/api/v1/pharmacist/reviews",
        json={
            "prescription_id": queued["id"],
            "decision": "unreadable",
            "note": "Document image cannot be read",
        },
        headers=pharmacist,
    )
    assert reviewed.status_code == 201, reviewed.text
    read = await client.get(f"/api/v1/prescriptions/{queued['id']}", headers=patient)
    assert read.json()["verification_status"] == "unverified"
    assert read.json()["review_requested_at"] is None
    queue = await client.get("/api/v1/pharmacist/queue", headers=pharmacist)
    assert queue.json() == []
    history = await client.get("/api/v1/pharmacist/history", headers=pharmacist)
    assert history.json()[0]["decision"] == "unreadable"
    analytics = await client.get("/api/v1/analytics/pharmacist", headers=pharmacist)
    assert analytics.json()["verified_today"] == 0


async def test_alert_import_requires_source_and_date_then_search_matches(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    patient, _ = await onboard(client, make_token, uuid4())
    row = {
        "product": "Samplecillin",
        "batch": "B-100",
        "manufacturer": "Sample Labs",
        "reason": "Recalled sample batch",
        "source_url": "https://example.test/alerts/samplecillin",
        "alert_date": "2026-12-01",
    }
    empty = await client.get("/api/v1/alerts?product=samplecillin&batch=b-100", headers=patient)
    assert empty.status_code == 200, empty.text
    assert empty.json() == []
    for bad_row in (
        {key: value for key, value in row.items() if key != "source_url"},
        {**row, "source_url": "  "},
        {key: value for key, value in row.items() if key != "alert_date"},
        {**row, "alert_date": ""},
    ):
        rejected = await client.post(
            "/api/v1/admin/alerts/import", json={"rows": [bad_row]}, headers=admin
        )
        assert rejected.status_code == 422, rejected.text
    still_empty = await client.get(
        "/api/v1/alerts?product=Samplecillin&batch=B-100", headers=patient
    )
    assert still_empty.json() == []
    imported = await client.post("/api/v1/admin/alerts/import", json={"rows": [row]}, headers=admin)
    assert imported.status_code == 200, imported.text
    assert imported.json() == {"imported": 1}
    matched = await client.get("/api/v1/alerts?product=SAMPLECILLIN&batch=b-100", headers=patient)
    assert len(matched.json()) == 1
    assert matched.json()[0]["source_url"] == row["source_url"]
    assert matched.json()[0]["alert_date"] == "2026-12-01"
    other_batch = await client.get(
        "/api/v1/alerts?product=Samplecillin&batch=B-200", headers=patient
    )
    assert other_batch.json() == []
    updated = await client.post(
        "/api/v1/admin/alerts/import",
        json={"rows": [{**row, "reason": "Updated recall reason"}]},
        headers=admin,
    )
    assert updated.json() == {"imported": 1}
    matched_again = await client.get(
        "/api/v1/alerts?product=Samplecillin&batch=B-100", headers=patient
    )
    assert len(matched_again.json()) == 1
    assert matched_again.json()[0]["reason"] == "Updated recall reason"
    csv_text = (
        "product,batch,manufacturer,reason,source_url,alert_date\n"
        "Csvcillin,C-9,,Csv recall,https://example.test/alerts/csv,2026-12-02\n"
    )
    csv_imported = await client.post(
        "/api/v1/admin/alerts/import", json={"csv": csv_text}, headers=admin
    )
    assert csv_imported.status_code == 200, csv_imported.text
    assert csv_imported.json() == {"imported": 1}
    csv_matched = await client.get("/api/v1/alerts?product=csvcillin&batch=c-9", headers=patient)
    assert len(csv_matched.json()) == 1
    bad_csv = (
        "product,batch,manufacturer,reason,source_url,alert_date\n"
        "Badcillin,D-1,,No source,,2026-12-03\n"
    )
    bad_import = await client.post(
        "/api/v1/admin/alerts/import", json={"csv": bad_csv}, headers=admin
    )
    assert bad_import.status_code == 422, bad_import.text
    bad_search = await client.get("/api/v1/alerts?product=Badcillin&batch=D-1", headers=patient)
    assert bad_search.json() == []


async def test_alert_report_and_admin_moderation_denied_for_non_admin(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    patient, _ = await onboard(client, make_token, uuid4())
    assert (await client.get("/api/v1/alerts")).status_code == 401
    created = await client.post(
        "/api/v1/alerts/reports",
        json={
            "product": "Samplecillin",
            "batch": "B-100",
            "city": "Lahore",
            "note": "Packaging looked different",
        },
        headers=patient,
    )
    assert created.status_code == 201, created.text
    assert created.json()["status"] == "open"
    report_id = created.json()["id"]
    denied_list = await client.get("/api/v1/admin/alert-reports", headers=patient)
    assert denied_list.status_code == 403
    denied_patch = await client.patch(
        f"/api/v1/admin/alert-reports/{report_id}",
        json={"status": "resolved"},
        headers=patient,
    )
    assert denied_patch.status_code == 403
    denied_import = await client.post(
        "/api/v1/admin/alerts/import",
        json={
            "rows": [
                {
                    "product": "Samplecillin",
                    "batch": "B-100",
                    "reason": "Recalled sample batch",
                    "source_url": "https://example.test/alerts/samplecillin",
                    "alert_date": "2026-12-01",
                }
            ]
        },
        headers=patient,
    )
    assert denied_import.status_code == 403
    listed = await client.get("/api/v1/admin/alert-reports", headers=admin)
    assert listed.status_code == 200, listed.text
    assert [entry["id"] for entry in listed.json()] == [report_id]
    patched = await client.patch(
        f"/api/v1/admin/alert-reports/{report_id}",
        json={"status": "reviewing"},
        headers=admin,
    )
    assert patched.status_code == 200, patched.text
    assert patched.json()["status"] == "reviewing"
    invalid = await client.patch(
        f"/api/v1/admin/alert-reports/{report_id}",
        json={"status": "genuine"},
        headers=admin,
    )
    assert invalid.status_code == 422
    missing = await client.patch(
        f"/api/v1/admin/alert-reports/{uuid4()}",
        json={"status": "resolved"},
        headers=admin,
    )
    assert missing.status_code == 404


async def test_claim_assignment_and_review_validation(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    first_pharmacist = await make_pharmacist(client, make_token, session_factory, admin)
    second_pharmacist = await make_pharmacist(client, make_token, session_factory, admin)
    patient, profile_id = await onboard(client, make_token, uuid4())
    queued = await queued_prescription(client, patient, profile_id)
    prescription_id = str(queued["id"])
    item_id = queued["items"][0]["id"]  # type: ignore[index]
    claim = await client.post(
        f"/api/v1/pharmacist/queue/{prescription_id}/claim", headers=first_pharmacist
    )
    assert claim.status_code == 200, claim.text
    assert claim.json()["claimed"] is True
    assert claim.json()["claimed_by_me"] is True
    again = await client.post(
        f"/api/v1/pharmacist/queue/{prescription_id}/claim", headers=first_pharmacist
    )
    assert again.status_code == 200, again.text
    other_claim = await client.post(
        f"/api/v1/pharmacist/queue/{prescription_id}/claim", headers=second_pharmacist
    )
    assert other_claim.status_code == 409, other_claim.text
    queue = await client.get("/api/v1/pharmacist/queue", headers=second_pharmacist)
    assert queue.headers["x-total-count"] == "1"
    assert queue.json()[0]["claimed"] is True
    assert queue.json()[0]["claimed_by_me"] is False
    blocked = await client.post(
        "/api/v1/pharmacist/reviews",
        json={"prescription_id": prescription_id, "decision": "approve"},
        headers=second_pharmacist,
    )
    assert blocked.status_code == 409, blocked.text
    empty_correct = await client.post(
        "/api/v1/pharmacist/reviews",
        json={"prescription_id": prescription_id, "decision": "correct", "changes": []},
        headers=first_pharmacist,
    )
    assert empty_correct.status_code == 422, empty_correct.text
    approve_with_changes = await client.post(
        "/api/v1/pharmacist/reviews",
        json={
            "prescription_id": prescription_id,
            "decision": "approve",
            "changes": [{"item_id": item_id, "strength": "250 mg"}],
        },
        headers=first_pharmacist,
    )
    assert approve_with_changes.status_code == 422, approve_with_changes.text
    corrected = await client.post(
        "/api/v1/pharmacist/reviews",
        json={
            "prescription_id": prescription_id,
            "decision": "correct",
            "changes": [{"item_id": item_id, "strength": "250 mg"}],
        },
        headers=first_pharmacist,
    )
    assert corrected.status_code == 201, corrected.text
    change = corrected.json()["changes"][0]
    assert change["item_id"] == item_id
    assert change["before"] == {"strength": "500 mg"}
    assert change["after"] == {"strength": "250 mg"}
    history = await client.get(
        "/api/v1/pharmacist/history?page=1&limit=1", headers=first_pharmacist
    )
    assert history.headers["x-total-count"] == "1"
    assert len(history.json()) == 1
    assert history.json()[0]["changes"][0]["before"]["strength"] == "500 mg"


async def test_alert_import_dedupe_validation_pagination_and_report_rate_limit(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    patient, _ = await onboard(client, make_token, uuid4())
    row = {
        "product": "Samplecillin",
        "batch": "B1",
        "manufacturer": "Sample Labs",
        "reason": "First reason",
        "source_url": "https://example.test/alerts/b1",
        "alert_date": "2026-12-01",
    }
    bad_url = await client.post(
        "/api/v1/admin/alerts/import",
        json={"rows": [{**row, "source_url": "ftp://example.test/b1"}]},
        headers=admin,
    )
    assert bad_url.status_code == 422, bad_url.text
    future = await client.post(
        "/api/v1/admin/alerts/import",
        json={"rows": [{**row, "alert_date": "2999-01-01"}]},
        headers=admin,
    )
    assert future.status_code == 422, future.text
    imported = await client.post(
        "/api/v1/admin/alerts/import",
        json={"rows": [row, {**row, "reason": "Updated reason"}]},
        headers=admin,
    )
    assert imported.status_code == 200, imported.text
    assert imported.json()["imported"] == 1
    alerts = await client.get("/api/v1/alerts?page=1&limit=1", headers=patient)
    assert alerts.headers["x-total-count"] == "1"
    assert alerts.json()[0]["reason"] == "Updated reason"
    for index in range(10):
        report = await client.post(
            "/api/v1/alerts/reports",
            json={"product": "Samplecillin", "batch": f"B{index}", "city": "Lahore"},
            headers=patient,
        )
        assert report.status_code == 201, report.text
    limited = await client.post(
        "/api/v1/alerts/reports",
        json={"product": "Samplecillin", "batch": "BX", "city": "Lahore"},
        headers=patient,
    )
    assert limited.status_code == 429, limited.text
    reports = await client.get("/api/v1/admin/alert-reports?page=2&limit=5", headers=admin)
    assert reports.headers["x-total-count"] == "10"
    assert len(reports.json()) == 5

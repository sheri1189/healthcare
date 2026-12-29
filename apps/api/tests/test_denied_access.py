from uuid import UUID, uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from tests.conftest import TokenFactory
from tests.test_dental_recall import add_document
from tests.test_medicines import create, onboard
from tests.test_vitals import add as add_vital


@pytest.mark.parametrize(
    "method,path",
    [
        ("GET", "/api/v1/profiles"),
        ("GET", "/api/v1/documents"),
        ("GET", "/api/v1/prescriptions"),
        ("GET", "/api/v1/vitals"),
        ("GET", "/api/v1/followups"),
        ("GET", "/api/v1/consents"),
        ("GET", "/api/v1/clinics"),
        ("GET", "/api/v1/dental/plans"),
        ("GET", "/api/v1/student/cases"),
        ("GET", "/api/v1/pharmacist/queue"),
        ("GET", "/api/v1/donors/search"),
        ("GET", "/api/v1/admin/overview"),
        ("GET", "/api/v1/me"),
    ],
)
async def test_routes_require_login(client: AsyncClient, method: str, path: str) -> None:
    response = await client.request(method, path)
    assert response.status_code == 401, path


async def test_other_user_cannot_read_or_change_owner_data(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    owner, profile_id = await onboard(client, make_token, uuid4())
    other, _ = await onboard(client, make_token, uuid4())
    document_id = await add_document(session_factory, profile_id, "radiograph")
    prescription = await create(client, owner, profile_id)
    prescription_id = str(prescription["id"])
    vital = await add_vital(client, owner, profile_id)
    consent = await client.post("/api/v1/consents", json={"type": "share_record"}, headers=owner)
    assert consent.status_code == 201, consent.text
    consent_id = consent.json()["id"]
    followups = await client.get(f"/api/v1/followups?profile_id={profile_id}", headers=owner)
    assert followups.status_code == 200, followups.text
    followup_id = followups.json()[0]["id"] if followups.json() else str(uuid4())

    cases: list[tuple[str, str, dict[str, object] | None]] = [
        ("GET", f"/api/v1/profiles/{profile_id}", None),
        ("PATCH", f"/api/v1/profiles/{profile_id}", {"name": "Changed"}),
        ("DELETE", f"/api/v1/profiles/{profile_id}", None),
        ("GET", f"/api/v1/profiles/{profile_id}/export.pdf", None),
        ("GET", f"/api/v1/documents?profile_id={profile_id}", None),
        ("GET", f"/api/v1/documents/{document_id}", None),
        ("DELETE", f"/api/v1/documents/{document_id}", None),
        ("GET", f"/api/v1/prescriptions?profile_id={profile_id}", None),
        ("GET", f"/api/v1/prescriptions/{prescription_id}", None),
        ("DELETE", f"/api/v1/prescriptions/{prescription_id}", None),
        ("POST", f"/api/v1/prescriptions/{prescription_id}/submit-review", None),
        ("GET", f"/api/v1/vitals?profile_id={profile_id}", None),
        ("DELETE", f"/api/v1/vitals/{vital['id']}", None),
        ("GET", f"/api/v1/followups?profile_id={profile_id}", None),
        ("POST", f"/api/v1/followups/{followup_id}/answer", {"answer": "better"}),
        ("DELETE", f"/api/v1/consents/{consent_id}", None),
        ("GET", f"/api/v1/profiles/{profile_id}/access", None),
        ("GET", f"/api/v1/dental/{profile_id}/chart", None),
        ("PUT", f"/api/v1/dental/{profile_id}/chart", {"records": []}),
        ("GET", f"/api/v1/dental/plans?profile_id={profile_id}", None),
        ("GET", f"/api/v1/visits?profile_id={profile_id}", None),
        ("GET", "/api/v1/pharmacist/queue", None),
        ("GET", "/api/v1/pharmacist/history", None),
        ("GET", "/api/v1/analytics/pharmacist", None),
        ("GET", "/api/v1/student/cases", None),
        ("GET", "/api/v1/student/quota", None),
        ("GET", "/api/v1/student/matches", None),
        ("GET", "/api/v1/admin/overview", None),
        ("GET", "/api/v1/admin/professionals", None),
        ("GET", "/api/v1/admin/medicines", None),
        ("GET", "/api/v1/admin/colleges", None),
        ("POST", "/api/v1/clinics", {"name": "Demo", "city": "Lahore"}),
        ("PATCH", f"/api/v1/blood-requests/{uuid4()}", {"status": "accepted"}),
    ]
    for method, path, body in cases:
        if path == "/api/v1/student/cases":
            response = await client.request(method, path, headers=other)
            assert response.status_code in (200, 403, 404), path
            if response.status_code == 200:
                assert response.json() == [], path
            continue
        response = await client.request(method, path, json=body, headers=other)
        assert response.status_code in (403, 404), (method, path, response.status_code)

    still_owner = await client.get(f"/api/v1/profiles/{profile_id}", headers=owner)
    assert still_owner.status_code == 200
    assert isinstance(UUID(profile_id), UUID)

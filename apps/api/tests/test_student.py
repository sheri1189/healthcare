from uuid import UUID, uuid4

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from tests.conftest import TokenFactory
from tests.test_clinic import make_admin, make_professional
from tests.test_medicines import onboard


async def setup_college(
    client: AsyncClient, admin: dict[str, str], verified: bool = True
) -> tuple[str, str]:
    college = await client.post(
        "/api/v1/admin/colleges",
        json={"name": "Demo Dental College", "city": "Lahore", "verified": verified},
        headers=admin,
    )
    assert college.status_code == 201, college.text
    quota = await client.post(
        "/api/v1/admin/quotas",
        json={
            "college_id": college.json()["id"],
            "year": 3,
            "department": "Operative",
            "procedure": "Composite filling",
            "required_count": 2,
        },
        headers=admin,
    )
    assert quota.status_code == 201, quota.text
    return college.json()["id"], quota.json()["id"]


async def make_student(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    admin: dict[str, str],
    college_id: str,
) -> tuple[UUID, dict[str, str]]:
    student_id = uuid4()
    headers, _, _ = await make_professional(
        client, make_token, session_factory, admin, student_id, type_="student"
    )
    linked = await client.put(
        "/api/v1/student/me", json={"college_id": college_id, "year": 3}, headers=headers
    )
    assert linked.status_code == 200, linked.text
    return student_id, headers


async def make_supervisor(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    admin: dict[str, str],
    college_id: str,
) -> tuple[UUID, dict[str, str]]:
    supervisor_id = uuid4()
    headers, _, _ = await make_professional(
        client, make_token, session_factory, admin, supervisor_id, type_="supervisor"
    )
    linked = await client.put(
        "/api/v1/student/supervisor-colleges", json={"college_id": college_id}, headers=headers
    )
    assert linked.status_code == 201, linked.text
    return supervisor_id, headers


async def test_quota_counts_approved_only_and_supervisor_review(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    college_id, quota_id = await setup_college(client, admin)
    _, student = await make_student(client, make_token, session_factory, admin, college_id)
    supervisor_id, supervisor = await make_supervisor(
        client, make_token, session_factory, admin, college_id
    )
    _other_id, other_supervisor = await make_supervisor(
        client, make_token, session_factory, admin, college_id
    )
    created = await client.post(
        "/api/v1/student/cases",
        json={
            "requirement_id": quota_id,
            "anonymized_ref": "CASE-001",
            "date": "2026-12-20",
            "supervisor_id": str(supervisor_id),
        },
        headers=student,
    )
    assert created.status_code == 201, created.text
    case_id = created.json()["id"]
    identity = await client.post(
        "/api/v1/student/cases",
        json={
            "requirement_id": quota_id,
            "anonymized_ref": "0300-1234567",
            "date": "2026-12-20",
        },
        headers=student,
    )
    assert identity.status_code == 422
    submitted = await client.post(f"/api/v1/student/cases/{case_id}/submit", headers=student)
    assert submitted.status_code == 200
    quota = await client.get("/api/v1/student/quota", headers=student)
    assert quota.json()["rings"][0]["approved_count"] == 0
    assert quota.json()["rings"][0]["pending_count"] == 1
    wrong = await client.post(
        f"/api/v1/student/cases/{case_id}/approve", json={}, headers=other_supervisor
    )
    assert wrong.status_code == 403
    not_supervisor = await client.post(
        f"/api/v1/student/cases/{case_id}/approve", json={}, headers=student
    )
    assert not_supervisor.status_code == 403
    approved = await client.post(
        f"/api/v1/student/cases/{case_id}/approve",
        json={"remarks": "Good work"},
        headers=supervisor,
    )
    assert approved.status_code == 200, approved.text
    assert approved.json()["status"] == "approved"
    quota = await client.get("/api/v1/analytics/student", headers=student)
    assert quota.json()["rings"][0]["approved_count"] == 1
    assert quota.json()["rings"][0]["remaining_count"] == 1
    logbook = await client.get("/api/v1/student/logbook.pdf", headers=student)
    assert logbook.status_code == 200
    assert logbook.content.startswith(b"%PDF")
    assert b"CASE-001" in logbook.content


async def test_other_student_cannot_touch_cases(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    college_id, quota_id = await setup_college(client, admin)
    _, student = await make_student(client, make_token, session_factory, admin, college_id)
    _, other = await make_student(client, make_token, session_factory, admin, college_id)
    created = await client.post(
        "/api/v1/student/cases",
        json={"requirement_id": quota_id, "anonymized_ref": "CASE-9", "date": "2026-12-20"},
        headers=student,
    )
    case_id = created.json()["id"]
    assert (await client.get("/api/v1/student/cases", headers=other)).json() == []
    patched = await client.patch(
        f"/api/v1/student/cases/{case_id}", json={"remarks": "x"}, headers=other
    )
    assert patched.status_code == 404
    deleted = await client.delete(f"/api/v1/student/cases/{case_id}", headers=other)
    assert deleted.status_code == 404


async def test_matching_consent_identity_and_unverified_college(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    college_id, _ = await setup_college(client, admin)
    unverified_id, _ = await setup_college(client, admin, verified=False)
    _, student = await make_student(client, make_token, session_factory, admin, college_id)
    supervisor_id, _ = await make_supervisor(client, make_token, session_factory, admin, college_id)
    patient, profile_id = await onboard(client, make_token, uuid4())
    body = {
        "profile_id": profile_id,
        "procedure": "Scaling",
        "college_id": college_id,
        "city": "Lahore",
    }
    no_consent = await client.post("/api/v1/student/match-requests", json=body, headers=patient)
    assert no_consent.status_code == 403
    assert no_consent.json()["code"] == "consent_required"
    granted = await client.post(
        "/api/v1/consents", json={"type": "student_matching"}, headers=patient
    )
    assert granted.status_code in (200, 201), granted.text
    unverified = await client.post(
        "/api/v1/student/match-requests",
        json={**body, "college_id": unverified_id},
        headers=patient,
    )
    assert unverified.status_code == 403
    assert unverified.json()["code"] == "college_not_verified"
    created = await client.post("/api/v1/student/match-requests", json=body, headers=patient)
    assert created.status_code == 201, created.text
    match_id = created.json()["id"]
    available = await client.get("/api/v1/student/matches", headers=student)
    assert len(available.json()) == 1
    assert available.json()[0]["profile_name"] is None
    assert available.json()[0]["profile_id"] is None
    accepted = await client.post(
        f"/api/v1/student/matches/{match_id}/accept",
        json={"supervisor_id": str(supervisor_id)},
        headers=student,
    )
    assert accepted.status_code == 200, accepted.text
    assert accepted.json()["profile_name"] is None
    hidden = await client.get(f"/api/v1/student/matches/{match_id}", headers=student)
    assert hidden.json()["profile_name"] is None
    confirmed = await client.post(f"/api/v1/student/matches/{match_id}/confirm", headers=patient)
    assert confirmed.status_code == 200
    revealed = await client.get(f"/api/v1/student/matches/{match_id}", headers=student)
    assert revealed.json()["profile_name"]
    assert revealed.json()["profile_id"] == profile_id


async def test_unverified_college_student_cannot_see_matches(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    college_id, _ = await setup_college(client, admin, verified=False)
    _, student = await make_student(client, make_token, session_factory, admin, college_id)
    response = await client.get("/api/v1/student/matches", headers=student)
    assert response.status_code == 403
    assert response.json()["code"] == "college_not_verified"
    public = await client.get("/api/v1/colleges", headers=student)
    assert public.json() == []
    not_admin = await client.post(
        "/api/v1/admin/colleges", json={"name": "X College", "city": "Lahore"}, headers=student
    )
    assert not_admin.status_code == 403


async def test_supervisors_list_verified_linked_only_and_denied_for_patient(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    college_id, _ = await setup_college(client, admin)
    other_college_id, _ = await setup_college(client, admin)
    _, student = await make_student(client, make_token, session_factory, admin, college_id)
    supervisor_id, _ = await make_supervisor(client, make_token, session_factory, admin, college_id)
    await make_supervisor(client, make_token, session_factory, admin, other_college_id)
    pending_id = uuid4()
    pending_headers, _, _ = await make_professional(
        client, make_token, session_factory, admin, pending_id, type_="supervisor", approve=False
    )
    assert pending_headers
    listed = await client.get(
        f"/api/v1/student/supervisors?college_id={college_id}", headers=student
    )
    assert listed.status_code == 200, listed.text
    assert [row["id"] for row in listed.json()] == [str(supervisor_id)]
    assert listed.json()[0]["name"]
    own_college = await client.get("/api/v1/student/supervisors", headers=student)
    assert [row["id"] for row in own_college.json()] == [str(supervisor_id)]
    admin_list = await client.get(
        f"/api/v1/student/supervisors?college_id={college_id}", headers=admin
    )
    assert admin_list.status_code == 200
    patient, _ = await onboard(client, make_token, uuid4())
    denied = await client.get(
        f"/api/v1/student/supervisors?college_id={college_id}", headers=patient
    )
    assert denied.status_code == 403

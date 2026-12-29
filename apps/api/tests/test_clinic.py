from uuid import UUID, uuid4

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.user import User
from tests.conftest import TokenFactory
from tests.test_medicines import onboard


async def make_admin(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_id: UUID,
) -> dict[str, str]:
    headers, _ = await onboard(client, make_token, user_id)
    async with session_factory() as session:
        user = await session.get(User, user_id)
        assert user is not None
        user.role = "admin"
        await session.commit()
    return headers


async def make_professional(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    admin_headers: dict[str, str],
    user_id: UUID,
    type_: str = "doctor",
    approve: bool = True,
) -> tuple[dict[str, str], str, str]:
    headers, profile_id = await onboard(client, make_token, user_id)
    created = await client.post(
        "/api/v1/professionals",
        json={
            "type": type_,
            "registration_no": f"REG-{user_id.hex[:6]}",
            "council": "Demo Council",
        },
        headers=headers,
    )
    assert created.status_code == 201, created.text
    professional_id = created.json()["id"]
    if approve:
        approved = await client.post(
            f"/api/v1/admin/professionals/{professional_id}/approve", headers=admin_headers
        )
        assert approved.status_code == 200, approved.text
        assert approved.json()["status"] == "verified"
    return headers, profile_id, professional_id


async def make_clinic(
    client: AsyncClient, headers: dict[str, str], name: str = "Demo Clinic", city: str = "Lahore"
) -> dict[str, object]:
    response = await client.post(
        "/api/v1/clinics",
        json={"name": name, "type": "clinic", "city": city, "address": "1 Demo Road"},
        headers=headers,
    )
    assert response.status_code == 201, response.text
    body: dict[str, object] = response.json()
    return body


async def test_pending_professional_cannot_create_clinic_and_admin_approves(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    doctor_id = uuid4()
    headers, _, professional_id = await make_professional(
        client, make_token, session_factory, admin, doctor_id, approve=False
    )
    refused = await client.post(
        "/api/v1/clinics", json={"name": "Demo", "city": "Lahore"}, headers=headers
    )
    assert refused.status_code == 403
    assert refused.json()["code"] == "professional_not_verified"
    pending = await client.get("/api/v1/admin/professionals?status=pending", headers=admin)
    assert [row["id"] for row in pending.json()] == [professional_id]
    not_admin = await client.post(
        f"/api/v1/admin/professionals/{professional_id}/approve", headers=headers
    )
    assert not_admin.status_code == 403
    approved = await client.post(
        f"/api/v1/admin/professionals/{professional_id}/approve", headers=admin
    )
    assert approved.json()["status"] == "verified"
    clinic = await make_clinic(client, headers)
    assert clinic["staff"][0]["role"] == "owner"  # type: ignore[index]


async def test_clinic_prices_staff_and_authorization_between_clinics(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    owner, _, _ = await make_professional(client, make_token, session_factory, admin, uuid4())
    other, _, _ = await make_professional(client, make_token, session_factory, admin, uuid4())
    clinic = await make_clinic(client, owner)
    other_clinic = await make_clinic(client, other, name="Other Clinic", city="Karachi")
    price = await client.post(
        f"/api/v1/clinics/{clinic['id']}/prices",
        json={"name": "Consultation", "category": "general", "min_price": 1000, "max_price": 2000},
        headers=owner,
    )
    assert price.status_code == 201, price.text
    denied = await client.post(
        f"/api/v1/clinics/{clinic['id']}/prices",
        json={"name": "X", "min_price": 1, "max_price": 2},
        headers=other,
    )
    assert denied.status_code == 403
    denied_patch = await client.patch(
        f"/api/v1/clinics/{clinic['id']}", json={"city": "Multan"}, headers=other
    )
    assert denied_patch.status_code == 403
    listed = await client.get("/api/v1/clinics?city=lahore", headers=other)
    assert [row["id"] for row in listed.json()] == [clinic["id"]]
    assert listed.json()[0]["prices"][0]["name"] == "Consultation"
    detail = await client.get(f"/api/v1/clinics/{other_clinic['id']}", headers=owner)
    assert detail.status_code == 200
    staff_user = uuid4()
    await onboard(client, make_token, staff_user)
    added = await client.post(
        f"/api/v1/clinics/{clinic['id']}/staff",
        json={"user_id": str(staff_user), "role": "receptionist"},
        headers=owner,
    )
    assert added.status_code == 201, added.text
    denied_staff = await client.post(
        f"/api/v1/clinics/{clinic['id']}/staff",
        json={"user_id": str(uuid4()), "role": "receptionist"},
        headers=other,
    )
    assert denied_staff.status_code == 403


async def test_appointment_and_queue_order_one_active_never_reuse(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    doctor, _, professional_id = await make_professional(
        client, make_token, session_factory, admin, uuid4()
    )
    clinic = await make_clinic(client, doctor)
    patient_a, profile_a = await onboard(client, make_token, uuid4())
    patient_b, profile_b = await onboard(client, make_token, uuid4())
    stranger, _ = await onboard(client, make_token, uuid4())
    appointment = await client.post(
        "/api/v1/appointments",
        json={
            "clinic_id": clinic["id"],
            "profile_id": profile_a,
            "professional_id": professional_id,
            "starts_at": "2026-12-29T10:00:00+05:00",
            "reason": "Checkup",
        },
        headers=patient_a,
    )
    assert appointment.status_code == 201, appointment.text
    denied_booking = await client.post(
        "/api/v1/appointments",
        json={
            "clinic_id": clinic["id"],
            "profile_id": profile_a,
            "starts_at": "2026-12-29T11:00:00+05:00",
        },
        headers=stranger,
    )
    assert denied_booking.status_code == 404
    denied_confirm = await client.patch(
        f"/api/v1/appointments/{appointment.json()['id']}",
        json={"status": "confirmed"},
        headers=patient_a,
    )
    assert denied_confirm.status_code == 403
    confirmed = await client.patch(
        f"/api/v1/appointments/{appointment.json()['id']}",
        json={"status": "confirmed"},
        headers=doctor,
    )
    assert confirmed.status_code == 200
    assert appointment.json()["patient_name"] is None
    assert confirmed.json()["patient_name"]
    staff_list = await client.get(f"/api/v1/appointments?clinic_id={clinic['id']}", headers=doctor)
    assert staff_list.json()[0]["patient_name"] == confirmed.json()["patient_name"]
    own_list = await client.get("/api/v1/appointments", headers=patient_a)
    assert own_list.json()[0]["patient_name"] is None
    first = await client.post(
        "/api/v1/queue/tokens",
        json={
            "clinic_id": clinic["id"],
            "profile_id": profile_a,
            "professional_id": professional_id,
        },
        headers=patient_a,
    )
    assert first.status_code == 201, first.text
    assert first.json()["number"] == 1
    assert first.json()["position"] == 1
    duplicate = await client.post(
        "/api/v1/queue/tokens",
        json={"clinic_id": clinic["id"], "profile_id": profile_a},
        headers=patient_a,
    )
    assert duplicate.status_code == 409
    second = await client.post(
        "/api/v1/queue/tokens",
        json={"clinic_id": clinic["id"], "profile_id": profile_b},
        headers=patient_b,
    )
    assert second.json()["number"] == 2
    assert second.json()["position"] == 2
    today = await client.get(f"/api/v1/queue/clinics/{clinic['id']}/today", headers=stranger)
    assert today.status_code == 200
    assert today.json()["tokens"] == [
        {"number": 1, "status": "waiting"},
        {"number": 2, "status": "waiting"},
    ]
    assert "profile" not in today.text
    denied_next = await client.post(
        "/api/v1/queue/next", json={"clinic_id": clinic["id"]}, headers=patient_a
    )
    assert denied_next.status_code == 403
    called = await client.post(
        "/api/v1/queue/next", json={"clinic_id": clinic["id"]}, headers=doctor
    )
    assert called.json()["current_number"] == 1
    assert called.json()["waiting_count"] == 1
    called_next = await client.post(
        "/api/v1/queue/next", json={"clinic_id": clinic["id"]}, headers=doctor
    )
    assert called_next.json()["current_number"] == 2
    patient_c, profile_c = await onboard(client, make_token, uuid4())
    third = await client.post(
        "/api/v1/queue/tokens",
        json={"clinic_id": clinic["id"], "profile_id": profile_c},
        headers=patient_c,
    )
    assert third.json()["number"] == 3
    mine = await client.get("/api/v1/queue/tokens/mine", headers=patient_c)
    assert [row["number"] for row in mine.json()] == [3]


async def test_visits_dental_chart_plans_and_analytics_authorization(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    from datetime import UTC, datetime, timedelta

    admin = await make_admin(client, make_token, session_factory, uuid4())
    dentist, _, dentist_id = await make_professional(
        client, make_token, session_factory, admin, uuid4(), type_="dentist"
    )
    other_dentist, _, other_dentist_id = await make_professional(
        client, make_token, session_factory, admin, uuid4(), type_="dentist"
    )
    clinic = await make_clinic(client, dentist, name="Demo Dental")
    patient, profile_id = await onboard(client, make_token, uuid4())
    today = datetime.now(UTC).date().isoformat()
    denied_visit = await client.post(
        "/api/v1/visits",
        json={
            "profile_id": profile_id,
            "professional_id": dentist_id,
            "clinic_id": clinic["id"],
            "date": today,
            "type": "dental",
        },
        headers=dentist,
    )
    assert denied_visit.status_code == 403
    token = await client.post(
        "/api/v1/queue/tokens",
        json={"clinic_id": clinic["id"], "profile_id": profile_id, "professional_id": dentist_id},
        headers=patient,
    )
    assert token.status_code == 201, token.text
    visit = await client.post(
        "/api/v1/visits",
        json={
            "profile_id": profile_id,
            "professional_id": dentist_id,
            "clinic_id": clinic["id"],
            "date": today,
            "type": "dental",
            "notes": "Demo notes",
        },
        headers=dentist,
    )
    assert visit.status_code == 201, visit.text
    invalid_fdi = await client.put(
        f"/api/v1/dental/{profile_id}/chart",
        json={"records": [{"tooth_fdi": 19, "condition": "caries"}]},
        headers=dentist,
    )
    assert invalid_fdi.status_code == 422
    chart = await client.put(
        f"/api/v1/dental/{profile_id}/chart",
        json={
            "records": [
                {
                    "tooth_fdi": 16,
                    "surface": "occlusal",
                    "condition": "caries",
                    "procedure": "Filling",
                },
                {"tooth_fdi": 55, "condition": "healthy"},
            ]
        },
        headers=dentist,
    )
    assert chart.status_code == 200, chart.text
    assert [row["tooth_fdi"] for row in chart.json()["records"]] == [16, 55]
    denied_write = await client.put(
        f"/api/v1/dental/{profile_id}/chart",
        json={"records": [{"tooth_fdi": 11, "condition": "healthy"}]},
        headers=other_dentist,
    )
    assert denied_write.status_code == 403
    owner_chart = await client.get(f"/api/v1/dental/{profile_id}/chart", headers=patient)
    assert owner_chart.status_code == 200
    stranger_chart = await client.get(f"/api/v1/dental/{profile_id}/chart", headers=other_dentist)
    assert stranger_chart.status_code == 404
    future = (datetime.now(UTC) + timedelta(days=7)).isoformat()
    plan = await client.post(
        "/api/v1/dental/plans",
        json={
            "profile_id": profile_id,
            "title": "Demo plan",
            "estimate": 15000,
            "sittings": [
                {"sequence": 1, "scheduled_at": future, "procedure": "Filling", "teeth": [16]}
            ],
        },
        headers=dentist,
    )
    assert plan.status_code == 201, plan.text
    recalls = await client.get("/api/v1/dental/recalls/mine", headers=patient)
    assert len(recalls.json()) == 1
    assert recalls.json()[0]["teeth"] == [16]
    sitting_id = plan.json()["sittings"][0]["id"]
    updated = await client.patch(
        f"/api/v1/dental/plans/{plan.json()['id']}/sittings/{sitting_id}",
        json={"status": "done"},
        headers=dentist,
    )
    assert updated.json()["status"] == "done"
    analytics = await client.get(
        f"/api/v1/analytics/clinic?clinic_id={clinic['id']}&days=30", headers=dentist
    )
    assert analytics.status_code == 200, analytics.text
    assert analytics.json()["visit_types"] == [{"type": "dental", "count": 1}]
    denied_analytics = await client.get(
        f"/api/v1/analytics/clinic?clinic_id={clinic['id']}", headers=patient
    )
    assert denied_analytics.status_code == 403
    assert other_dentist_id != dentist_id


async def test_worse_followup_alerts_clinician_only_with_consent(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    from datetime import UTC, datetime, timedelta

    from sqlalchemy import select, update

    from app.models.clinic import Visit
    from app.models.followup import Followup
    from app.models.medicine import Prescription
    from tests.test_medicines import create, medicine

    admin = await make_admin(client, make_token, session_factory, uuid4())
    doctor, _, doctor_id = await make_professional(
        client, make_token, session_factory, admin, uuid4()
    )
    clinic = await make_clinic(client, doctor)
    patient, profile_id = await onboard(client, make_token, uuid4())
    await client.post(
        "/api/v1/queue/tokens",
        json={"clinic_id": clinic["id"], "profile_id": profile_id, "professional_id": doctor_id},
        headers=patient,
    )
    today = datetime.now(UTC).date()
    visit = await client.post(
        "/api/v1/visits",
        json={
            "profile_id": profile_id,
            "professional_id": doctor_id,
            "clinic_id": clinic["id"],
            "date": today.isoformat(),
        },
        headers=doctor,
    )
    assert visit.status_code == 201, visit.text
    prescription = await create(client, patient, profile_id, medicine())
    async with session_factory() as session:
        await session.execute(
            update(Prescription)
            .where(Prescription.id == UUID(str(prescription["id"])))
            .values(visit_id=UUID(visit.json()["id"]))
        )
        await session.execute(
            update(Followup)
            .where(Followup.prescription_id == UUID(str(prescription["id"])))
            .values(due_on=today - timedelta(days=1))
        )
        await session.commit()
        followup_id = (
            (
                await session.execute(
                    select(Followup.id)
                    .where(Followup.prescription_id == UUID(str(prescription["id"])))
                    .order_by(Followup.day_number)
                )
            )
            .scalars()
            .first()
        )
    answered = await client.post(
        f"/api/v1/followups/{followup_id}/answer", json={"answer": "worse"}, headers=patient
    )
    assert answered.status_code == 200, answered.text
    alerts = await client.get("/api/v1/clinician/alerts", headers=doctor)
    assert alerts.json() == []
    consent = await client.post(
        "/api/v1/consents", json={"type": "clinician_alerts"}, headers=patient
    )
    assert consent.status_code in (200, 201), consent.text
    async with session_factory() as session:
        second_id = (
            (
                await session.execute(
                    select(Followup.id)
                    .where(
                        Followup.prescription_id == UUID(str(prescription["id"])),
                        Followup.answered_at.is_(None),
                    )
                    .order_by(Followup.day_number)
                )
            )
            .scalars()
            .first()
        )
        visit_row = await session.get(Visit, UUID(visit.json()["id"]))
        assert visit_row is not None
    answered_second = await client.post(
        f"/api/v1/followups/{second_id}/answer", json={"answer": "worse"}, headers=patient
    )
    assert answered_second.status_code == 200, answered_second.text
    alerts = await client.get("/api/v1/clinician/alerts", headers=doctor)
    assert len(alerts.json()) == 1
    assert alerts.json()[0]["profile_id"] == profile_id

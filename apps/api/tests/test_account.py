import contextlib
from uuid import UUID

from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.audit import AuditLog
from app.models.consent import Consent
from app.models.document import Document
from app.models.followup import Followup
from app.models.medicine import DoseLog, Prescription
from app.models.profile import Profile
from app.models.user import User
from app.models.vital import Vital
from tests.conftest import FakeAuthAdmin, MemoryFileStore, TokenFactory, bearer
from tests.test_documents import onboard, png_bytes, upload
from tests.test_medicines import create


async def populate(
    client: AsyncClient, headers: dict[str, str], profile_id: str
) -> dict[str, object]:
    assert (await upload(client, headers, profile_id, png_bytes())).status_code == 201
    await client.post(
        "/api/v1/vitals",
        json={"profile_id": profile_id, "type": "weight", "value_1": 70},
        headers=headers,
    )
    return await create(client, headers, profile_id)


async def test_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/me/export")).status_code == 401
    assert (await client.delete("/api/v1/me")).status_code == 401


async def test_export_contains_own_data(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, file_store: MemoryFileStore
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await populate(client, headers, profile_id)
    response = await client.get("/api/v1/me/export", headers=headers)
    assert response.status_code == 200
    body = response.json()
    assert body["account"]["id"] == str(user_a)
    assert len(body["profiles"]) == 1
    assert len(body["documents"]) == 1
    assert len(body["vitals"]) == 1
    assert body["prescriptions"][0]["items"][0]["name"] == "Samplecillin"
    assert len(body["consents"]) == 1
    assert [item["day_number"] for item in body["followups"]] == [3, 7, 14]
    assert body["caregiver_access"] == []
    assert body["ai_extractions"] == []
    assert "file_path" not in body["documents"][0]


async def test_export_never_includes_other_users(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    headers_a, profile_a = await onboard(client, make_token, user_a)
    headers_b, _ = await onboard(client, make_token, user_b)
    await populate(client, headers_a, profile_a)
    body = (await client.get("/api/v1/me/export", headers=headers_b)).json()
    assert body["documents"] == []
    assert body["vitals"] == []
    assert body["prescriptions"] == []
    assert body["followups"] == []
    assert all(item["id"] != profile_a for item in body["profiles"])


async def test_delete_erases_everything(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    user_b: UUID,
    file_store: MemoryFileStore,
    auth_admin: FakeAuthAdmin,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    headers_a, profile_a = await onboard(client, make_token, user_a)
    headers_b, profile_b = await onboard(client, make_token, user_b)
    await populate(client, headers_a, profile_a)
    await populate(client, headers_b, profile_b)
    stored_before = len(file_store.files)
    response = await client.delete("/api/v1/me", headers=headers_a)
    assert response.status_code == 204
    assert auth_admin.deleted == [user_a]
    assert len(file_store.files) == stored_before - 1
    async with session_factory() as session:
        for model in (Document, Vital, Prescription, Followup):
            remaining = await session.execute(
                select(func.count()).select_from(model).where(model.profile_id == UUID(profile_a))
            )
            assert remaining.scalar_one() == 0
        assert (
            await session.execute(
                select(func.count()).select_from(Profile).where(Profile.owner_user_id == user_a)
            )
        ).scalar_one() == 0
        assert (
            await session.execute(
                select(func.count()).select_from(Consent).where(Consent.user_id == user_a)
            )
        ).scalar_one() == 0
        user = await session.get(User, user_a)
        assert user is not None
        assert user.deleted_at is not None
        assert user.phone is None
        assert (await session.execute(select(func.count()).select_from(DoseLog))).scalar_one() == 0
        actions = (
            (await session.execute(select(AuditLog.action).where(AuditLog.actor_id == user_a)))
            .scalars()
            .all()
        )
        assert "account.delete" in actions
        assert (
            await session.execute(
                select(func.count())
                .select_from(Document)
                .where(Document.profile_id == UUID(profile_b))
            )
        ).scalar_one() == 1
    after = await client.get("/api/v1/me", headers=headers_a)
    assert after.status_code == 404
    other = await client.get("/api/v1/profiles", headers=headers_b)
    assert other.json()["total"] == 1


async def test_failed_auth_deletion_keeps_data(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    auth_admin: FakeAuthAdmin,
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await populate(client, headers, profile_id)
    auth_admin.fail = True
    with contextlib.suppress(RuntimeError):
        await client.delete("/api/v1/me", headers=headers)
    auth_admin.fail = False
    body = (await client.get("/api/v1/me/export", headers=headers)).json()
    assert len(body["vitals"]) == 1
    assert bearer(make_token(user_a))["Authorization"].startswith("Bearer ")


async def test_export_and_delete_cover_extractions_grants_alerts_and_jobs(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    user_b: UUID,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    from datetime import UTC, datetime

    from app.models.access import CaregiverAlert, ProfileAccess
    from app.models.document import Document
    from app.models.extraction import Extraction
    from app.models.job import Job
    from app.models.medicine import DoseSchedule

    headers_a, profile_a = await onboard(client, make_token, user_a)
    headers_b, profile_b = await onboard(client, make_token, user_b)
    await populate(client, headers_a, profile_a)
    await create(client, headers_b, profile_b)
    async with session_factory() as session:
        document = (
            await session.execute(select(Document).where(Document.profile_id == UUID(profile_a)))
        ).scalar_one()
        extraction = Extraction(
            document_id=document.id,
            user_id=user_a,
            file_hash=document.file_hash,
            provider="mock",
            model="mock",
            status="done",
            cached=False,
            result_json={"items": []},
        )
        session.add(extraction)
        await session.flush()
        session.add(
            Job(
                type="extract_document",
                payload={"extraction_id": str(extraction.id)},
                run_at=datetime.now(UTC),
                status="done",
            )
        )
        schedule = (await session.execute(select(DoseSchedule))).scalars().first()
        assert schedule is not None
        session.add(ProfileAccess(profile_id=UUID(profile_b), grantee_user_id=user_a, scope="view"))
        session.add(
            CaregiverAlert(
                profile_id=UUID(profile_b),
                grantee_user_id=user_a,
                schedule_id=schedule.id,
                due_at=datetime.now(UTC),
                kind="missed",
            )
        )
        await session.commit()
    body = (await client.get("/api/v1/me/export", headers=headers_a)).json()
    assert body["export_version"] == 2
    assert len(body["ai_extractions"]) == 1
    assert len(body["shared_with_me"]) == 1
    assert body["shared_with_me"][0]["profile_id"] == profile_b
    assert len(body["received_caregiver_alerts"]) == 1
    assert body["received_caregiver_alerts"][0]["kind"] == "missed"
    assert (await client.delete("/api/v1/me", headers=headers_a)).status_code == 204
    async with session_factory() as session:
        for model, condition in (
            (Extraction, Extraction.user_id == user_a),
            (ProfileAccess, ProfileAccess.grantee_user_id == user_a),
            (CaregiverAlert, CaregiverAlert.grantee_user_id == user_a),
        ):
            count = (
                await session.execute(select(func.count()).select_from(model).where(condition))
            ).scalar_one()
            assert count == 0
        assert (await session.execute(select(func.count()).select_from(Job))).scalar_one() == 0

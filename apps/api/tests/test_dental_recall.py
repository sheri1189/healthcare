from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.document import Document
from app.services.recalls import scan_due_recalls
from tests.conftest import TokenFactory
from tests.test_clinic import make_admin, make_clinic, make_professional
from tests.test_medicines import onboard


async def add_document(
    session_factory: async_sessionmaker[AsyncSession], profile_id: str, type_: str
) -> str:
    async with session_factory() as session:
        document = Document(
            profile_id=UUID(profile_id),
            type=type_,
            file_path=f"demo/{uuid4()}.png",
            file_hash=uuid4().hex + uuid4().hex,
            mime="image/png",
            size=100,
        )
        session.add(document)
        await session.commit()
        return str(document.id)


async def test_radiograph_link_validation_and_recall_push(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    admin = await make_admin(client, make_token, session_factory, uuid4())
    dentist, _, dentist_id = await make_professional(
        client, make_token, session_factory, admin, uuid4(), type_="dentist"
    )
    clinic = await make_clinic(client, dentist, name="Demo Dental")
    patient, profile_id = await onboard(client, make_token, uuid4())
    token = await client.post(
        "/api/v1/queue/tokens",
        json={"clinic_id": clinic["id"], "profile_id": profile_id, "professional_id": dentist_id},
        headers=patient,
    )
    assert token.status_code == 201, token.text
    radiograph_id = await add_document(session_factory, profile_id, "radiograph")
    prescription_id = await add_document(session_factory, profile_id, "prescription")
    _, other_profile_id = await onboard(client, make_token, uuid4())
    other_radiograph_id = await add_document(session_factory, other_profile_id, "radiograph")

    bad_type = await client.put(
        f"/api/v1/dental/{profile_id}/chart",
        json={
            "records": [{"tooth_fdi": 16, "condition": "caries", "document_id": prescription_id}]
        },
        headers=dentist,
    )
    assert bad_type.status_code == 422
    assert bad_type.json()["code"] == "document_invalid"
    bad_owner = await client.post(
        "/api/v1/dental/plans",
        json={"profile_id": profile_id, "title": "Plan", "document_id": other_radiograph_id},
        headers=dentist,
    )
    assert bad_owner.status_code == 422

    chart = await client.put(
        f"/api/v1/dental/{profile_id}/chart",
        json={"records": [{"tooth_fdi": 16, "condition": "caries", "document_id": radiograph_id}]},
        headers=dentist,
    )
    assert chart.status_code == 200, chart.text
    assert chart.json()["records"][0]["document_id"] == radiograph_id

    soon = datetime.now(UTC) + timedelta(hours=2)
    plan = await client.post(
        "/api/v1/dental/plans",
        json={
            "profile_id": profile_id,
            "title": "Demo plan",
            "document_id": radiograph_id,
            "sittings": [
                {"sequence": 1, "scheduled_at": soon.isoformat(), "procedure": "Filling"},
                {
                    "sequence": 2,
                    "scheduled_at": (soon + timedelta(days=7)).isoformat(),
                    "procedure": "Review",
                },
            ],
        },
        headers=dentist,
    )
    assert plan.status_code == 201, plan.text
    assert plan.json()["document_id"] == radiograph_id

    sent: list[tuple[UUID, str, str]] = []

    async def fake_sender(session: AsyncSession, user_id: UUID, body: str, data_type: str) -> int:
        sent.append((user_id, body, data_type))
        return 1

    async with session_factory() as session:
        reminded = await scan_due_recalls(session, datetime.now(UTC), fake_sender)
    assert reminded == 1
    assert len(sent) == 1
    assert sent[0][1] == "You have an update"
    assert sent[0][2] == "dental_recall"
    async with session_factory() as session:
        again = await scan_due_recalls(session, datetime.now(UTC), fake_sender)
    assert again == 0
    assert len(sent) == 1

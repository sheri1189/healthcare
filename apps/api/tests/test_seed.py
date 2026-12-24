from uuid import UUID

from httpx import AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.medicine import DoseLog
from app.models.profile import Profile
from app.models.vital import Vital
from app.seed import SEED_EMAIL, seed_patient
from tests.conftest import TokenFactory, bearer


async def test_seed_creates_demo_data_once(
    session_factory: async_sessionmaker[AsyncSession], user_a: UUID
) -> None:
    async with session_factory() as session:
        first = await seed_patient(session, user_a)
    assert first["created"] == 1
    assert first["dose_logs"] > 10
    assert first["vitals"] > 10
    async with session_factory() as session:
        second = await seed_patient(session, user_a)
        assert second == {"created": 0}
        profiles = (
            (await session.execute(select(Profile).where(Profile.owner_user_id == user_a)))
            .scalars()
            .all()
        )
        assert sorted(item.relation for item in profiles) == ["parent", "self"]
        logs = (await session.execute(select(func.count()).select_from(DoseLog))).scalar_one()
        assert logs == first["dose_logs"]
        vitals = (await session.execute(select(func.count()).select_from(Vital))).scalar_one()
        assert vitals == first["vitals"]


async def test_seeded_user_can_use_the_api(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
) -> None:
    async with session_factory() as session:
        await seed_patient(session, user_a)
    headers = bearer(make_token(user_a, email=SEED_EMAIL))
    profiles = (await client.get("/api/v1/profiles", headers=headers)).json()["items"]
    parent = next(item for item in profiles if item["relation"] == "parent")
    stats = await client.get(
        f"/api/v1/analytics/patient?profile_id={parent['id']}&days=7", headers=headers
    )
    assert stats.status_code == 200
    body = stats.json()
    assert body["totals"]["taken"] > 0
    assert body["adherence_percent"] is not None
    vitals = await client.get(f"/api/v1/vitals?profile_id={parent['id']}", headers=headers)
    assert vitals.json()["total"] > 0

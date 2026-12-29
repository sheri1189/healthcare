from collections.abc import Awaitable, Callable
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.clinic import PlanSitting, TreatmentPlan
from app.models.profile import Profile
from app.services.push import send_push

PushSender = Callable[[AsyncSession, UUID, str, str], Awaitable[int]]


async def scan_due_recalls(
    session: AsyncSession,
    now: datetime | None = None,
    sender: PushSender = send_push,
) -> int:
    current = now or datetime.now(UTC)
    rows = (
        await session.execute(
            select(PlanSitting, Profile.owner_user_id)
            .join(TreatmentPlan, TreatmentPlan.id == PlanSitting.plan_id)
            .join(Profile, Profile.id == TreatmentPlan.profile_id)
            .where(
                PlanSitting.status == "scheduled",
                PlanSitting.scheduled_at.is_not(None),
                PlanSitting.scheduled_at >= current,
                PlanSitting.scheduled_at <= current + timedelta(hours=24),
                PlanSitting.recall_reminded_at.is_(None),
                Profile.deleted_at.is_(None),
            )
            .order_by(PlanSitting.scheduled_at)
        )
    ).all()
    for sitting, owner_id in rows:
        await sender(session, owner_id, "You have an update", "dental_recall")
        sitting.recall_reminded_at = current
    if rows:
        await session.commit()
    return len(rows)

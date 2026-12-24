from datetime import date, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.followup import FOLLOWUP_DAYS, Followup
from app.models.medicine import Prescription, PrescriptionItem
from app.schemas.followup import FollowupResponse


def schedule_followups(session: AsyncSession, prescription: Prescription, start: date) -> None:
    for day in FOLLOWUP_DAYS:
        session.add(
            Followup(
                profile_id=prescription.profile_id,
                prescription_id=prescription.id,
                day_number=day,
                due_on=start + timedelta(days=day),
            )
        )


async def to_responses(
    session: AsyncSession, followups: list[Followup], today: date
) -> list[FollowupResponse]:
    prescription_ids = {followup.prescription_id for followup in followups}
    names: dict[UUID, list[str]] = {}
    if prescription_ids:
        rows = await session.execute(
            select(PrescriptionItem.prescription_id, PrescriptionItem.name)
            .where(PrescriptionItem.prescription_id.in_(prescription_ids))
            .order_by(PrescriptionItem.created_at)
        )
        for prescription_id, name in rows.all():
            names.setdefault(prescription_id, []).append(name)
    return [
        FollowupResponse(
            id=followup.id,
            profile_id=followup.profile_id,
            prescription_id=followup.prescription_id,
            day_number=followup.day_number,
            due_on=followup.due_on,
            due=followup.due_on <= today,
            answer=followup.answer,
            answered_at=followup.answered_at,
            medicine_names=names.get(followup.prescription_id, []),
            contact_doctor=followup.answer == "worse",
        )
        for followup in followups
    ]

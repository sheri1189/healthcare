from datetime import UTC, date, datetime, time, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.medicine import DoseLog, DoseSchedule, Prescription, PrescriptionItem
from app.schemas.medicine import DoseResponse
from app.services.dosing import local_to_utc, occurrences, status_for


def aware(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


async def build_doses(
    session: AsyncSession, profile_id: UUID, from_date: date, to_date: date, now: datetime
) -> list[DoseResponse]:
    from_utc = local_to_utc(from_date, time(0, 0))
    to_utc = local_to_utc(to_date + timedelta(days=1), time(0, 0))
    rows = (
        await session.execute(
            select(DoseSchedule, PrescriptionItem)
            .join(PrescriptionItem, PrescriptionItem.id == DoseSchedule.item_id)
            .join(Prescription, Prescription.id == PrescriptionItem.prescription_id)
            .where(
                Prescription.profile_id == profile_id,
                Prescription.deleted_at.is_(None),
                PrescriptionItem.deleted_at.is_(None),
                DoseSchedule.active.is_(True),
            )
        )
    ).all()
    logs = {
        (log.schedule_id, aware(log.due_at)): log
        for log in (
            await session.execute(
                select(DoseLog).where(
                    DoseLog.schedule_id.in_([schedule.id for schedule, _ in rows]),
                    DoseLog.due_at >= from_utc,
                    DoseLog.due_at < to_utc,
                )
            )
        )
        .scalars()
        .all()
    }
    doses: list[DoseResponse] = []
    for schedule, item in rows:
        for due in occurrences(
            frequency=item.frequency,
            times=list(schedule.times),
            interval_hours=item.interval_hours,
            weekday=item.weekday,
            start_date=schedule.start_date,
            end_date=schedule.end_date,
            from_utc=from_utc,
            to_utc=to_utc,
        ):
            log = logs.get((schedule.id, due))
            doses.append(
                DoseResponse(
                    schedule_id=schedule.id,
                    item_id=item.id,
                    name=item.name,
                    strength=item.strength,
                    due_at=due,
                    status=status_for(log.status if log else None, due, now),
                    acted_at=log.acted_at if log else None,
                )
            )
    doses.sort(key=lambda dose: dose.due_at)
    return doses

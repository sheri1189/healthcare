from datetime import UTC, date, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.document import Document
from app.models.medicine import DoseSchedule, Prescription, PrescriptionItem
from app.schemas.medicine import ItemFields, ItemResponse, PrescriptionResponse, ScheduleResponse
from app.services.access import aware
from app.services.dosing import end_date_for, karachi_today


def build_item(prescription_id: UUID, fields: ItemFields, now: datetime) -> PrescriptionItem:
    return PrescriptionItem(
        prescription_id=prescription_id,
        name=fields.name,
        strength=fields.strength,
        frequency=fields.frequency,
        interval_hours=fields.interval_hours,
        weekday=fields.weekday,
        timing=fields.timing,
        duration_days=fields.duration_days,
        quantity=fields.quantity,
        confirmed_at=now,
    )


def refill_estimate_days(item: PrescriptionItem) -> float | None:
    if item.quantity is None:
        return None
    per_day = {
        "once_daily": 1.0,
        "twice_daily": 2.0,
        "thrice_daily": 3.0,
        "weekly": 1 / 7,
    }.get(item.frequency)
    if item.frequency == "every_n_hours" and item.interval_hours:
        per_day = 24 / item.interval_hours
    if per_day is None:
        return None
    return item.quantity / per_day


def build_schedule(item_id: UUID, fields: ItemFields, today: date) -> DoseSchedule:
    start = fields.start_date or today
    return DoseSchedule(
        item_id=item_id,
        times=sorted(fields.times),
        start_date=start,
        end_date=end_date_for(start, fields.duration_days),
        active=True,
    )


def to_fields(item: PrescriptionItem, schedule: DoseSchedule) -> ItemFields:
    return ItemFields(
        name=item.name,
        strength=item.strength,
        frequency=item.frequency,
        times=list(schedule.times),
        interval_hours=item.interval_hours,
        weekday=item.weekday,
        timing=item.timing,
        duration_days=item.duration_days,
        quantity=item.quantity,
        start_date=schedule.start_date,
    )


async def load_prescriptions(
    session: AsyncSession, prescription_ids: list[UUID]
) -> list[PrescriptionResponse]:
    if not prescription_ids:
        return []
    prescriptions = (
        (
            await session.execute(
                select(Prescription)
                .where(Prescription.id.in_(prescription_ids), Prescription.deleted_at.is_(None))
                .order_by(Prescription.created_at.desc())
            )
        )
        .scalars()
        .all()
    )
    items = (
        (
            await session.execute(
                select(PrescriptionItem)
                .where(
                    PrescriptionItem.prescription_id.in_(prescription_ids),
                    PrescriptionItem.deleted_at.is_(None),
                )
                .order_by(PrescriptionItem.created_at)
            )
        )
        .scalars()
        .all()
    )
    schedules = {
        schedule.item_id: schedule
        for schedule in (
            await session.execute(
                select(DoseSchedule).where(DoseSchedule.item_id.in_([item.id for item in items]))
            )
        )
        .scalars()
        .all()
    }
    document_ids = [row.document_id for row in prescriptions if row.document_id is not None]
    sample_documents = (
        set(
            (
                await session.execute(
                    select(Document.id).where(
                        Document.id.in_(document_ids), Document.is_sample.is_(True)
                    )
                )
            )
            .scalars()
            .all()
        )
        if document_ids
        else set()
    )
    grouped: dict[UUID, list[ItemResponse]] = {}
    for item in items:
        schedule = schedules.get(item.id)
        grouped.setdefault(item.prescription_id, []).append(
            ItemResponse(
                id=item.id,
                name=item.name,
                strength=item.strength,
                frequency=item.frequency,
                interval_hours=item.interval_hours,
                weekday=item.weekday,
                timing=item.timing,
                duration_days=item.duration_days,
                quantity=item.quantity,
                refill_estimate_days=refill_estimate_days(item),
                confirmed_at=aware(item.confirmed_at) if item.confirmed_at else None,
                schedule=ScheduleResponse.model_validate(schedule) if schedule else None,
            )
        )
    return [
        PrescriptionResponse(
            id=row.id,
            profile_id=row.profile_id,
            document_id=row.document_id,
            source=row.source,
            verification_status=row.verification_status,
            review_requested_at=aware(row.review_requested_at) if row.review_requested_at else None,
            is_sample=row.document_id in sample_documents,
            created_at=row.created_at,
            items=grouped.get(row.id, []),
        )
        for row in prescriptions
    ]


def now_utc() -> datetime:
    return datetime.now(UTC)


def today_karachi() -> date:
    return karachi_today()

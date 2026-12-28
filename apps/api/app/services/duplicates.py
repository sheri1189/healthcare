import re
from collections import defaultdict
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.medicine import DoseSchedule, Prescription, PrescriptionItem
from app.models.reference import MedicineRef
from app.schemas.duplicates import DuplicateAlert, DuplicateCheckResponse
from app.services.dosing import karachi_today


def brand_key(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", value.lower())


async def active_names(session: AsyncSession, profile_id: UUID) -> list[str]:
    today = karachi_today()
    rows = await session.execute(
        select(PrescriptionItem.name)
        .join(Prescription, Prescription.id == PrescriptionItem.prescription_id)
        .join(DoseSchedule, DoseSchedule.item_id == PrescriptionItem.id)
        .where(
            Prescription.profile_id == profile_id,
            Prescription.deleted_at.is_(None),
            PrescriptionItem.deleted_at.is_(None),
            DoseSchedule.active.is_(True),
            DoseSchedule.start_date <= today,
            or_(DoseSchedule.end_date.is_(None), DoseSchedule.end_date >= today),
        )
        .order_by(PrescriptionItem.created_at)
    )
    return list(rows.scalars().all())


async def check_duplicates(
    session: AsyncSession, profile_id: UUID, extra_names: list[str]
) -> DuplicateCheckResponse:
    names = [*await active_names(session, profile_id), *extra_names]
    keys = {brand_key(name) for name in names if brand_key(name)}
    salts: dict[str, str] = {}
    sources: set[str] = set()
    if keys:
        rows = await session.execute(
            select(MedicineRef.brand_key, MedicineRef.salt, MedicineRef.source).where(
                MedicineRef.brand_key.in_(keys)
            )
        )
        for brand, salt_value, source in rows.all():
            salts[brand] = salt_value
            sources.add(source)
    groups: dict[str, list[str]] = defaultdict(list)
    for name in names:
        salt = salts.get(brand_key(name))
        if salt is not None:
            groups[salt].append(name)
    alerts = [
        DuplicateAlert(salt=salt, names=members)
        for salt, members in sorted(groups.items())
        if len(members) > 1
    ]
    unknown = list(
        dict.fromkeys(name for name in names if brand_key(name) and brand_key(name) not in salts)
    )
    if not sources:
        data_source = "none"
    elif len(sources) == 1:
        data_source = next(iter(sources))
    else:
        data_source = "mixed"
    return DuplicateCheckResponse(alerts=alerts, data_source=data_source, unknown_names=unknown)

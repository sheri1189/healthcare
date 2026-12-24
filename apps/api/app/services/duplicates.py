import re
from collections import defaultdict
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.medicine import DoseSchedule, Prescription, PrescriptionItem
from app.models.reference import MedicineRef
from app.schemas.duplicates import DuplicateAlert, DuplicateCheckResponse


def brand_key(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", value.lower())


async def active_names(session: AsyncSession, profile_id: UUID) -> list[str]:
    rows = await session.execute(
        select(PrescriptionItem.name)
        .join(Prescription, Prescription.id == PrescriptionItem.prescription_id)
        .join(DoseSchedule, DoseSchedule.item_id == PrescriptionItem.id)
        .where(
            Prescription.profile_id == profile_id,
            Prescription.deleted_at.is_(None),
            PrescriptionItem.deleted_at.is_(None),
            DoseSchedule.active.is_(True),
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
    if keys:
        rows = await session.execute(
            select(MedicineRef.brand_key, MedicineRef.salt).where(MedicineRef.brand_key.in_(keys))
        )
        salts = dict(rows.all())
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
    return DuplicateCheckResponse(alerts=alerts, data_source="sample")

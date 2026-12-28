from datetime import UTC, date, datetime, timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.models.medicine import DoseLog, DoseSchedule, Prescription, PrescriptionItem
from app.models.profile import Profile
from app.models.user import User
from app.schemas.medicine import (
    DoseLogIn,
    DoseLogResult,
    DoseResponse,
    DoseSyncRequest,
    DoseSyncResponse,
)
from app.services.access import get_readable_profile, has_manage_access
from app.services.audit import record_audit
from app.services.dose_list import aware, build_doses
from app.services.dosing import (
    FUTURE_TOLERANCE,
    occurrences,
)

router = APIRouter(prefix="/doses", tags=["doses"])

MAX_RANGE_DAYS = 31


async def _owned_schedule(
    session: AsyncSession, user_id: UUID, schedule_id: UUID
) -> tuple[DoseSchedule, PrescriptionItem] | None:
    row = (
        await session.execute(
            select(DoseSchedule, PrescriptionItem, Profile)
            .join(PrescriptionItem, PrescriptionItem.id == DoseSchedule.item_id)
            .join(Prescription, Prescription.id == PrescriptionItem.prescription_id)
            .join(Profile, Profile.id == Prescription.profile_id)
            .where(
                DoseSchedule.id == schedule_id,
                Profile.deleted_at.is_(None),
                Prescription.deleted_at.is_(None),
                PrescriptionItem.deleted_at.is_(None),
            )
        )
    ).first()
    if row is None:
        return None
    profile = row[2]
    if profile.owner_user_id != user_id and not await has_manage_access(
        session, user_id, profile.id
    ):
        return None
    return (row[0], row[1])


async def _record(
    session: AsyncSession, user_id: UUID, entry: DoseLogIn, now: datetime
) -> tuple[DoseLog, str]:
    found = await _owned_schedule(session, user_id, entry.schedule_id)
    if found is None:
        raise ApiError(404, "schedule_not_found", "This medicine does not exist")
    schedule, item = found
    due_at = aware(entry.due_at).replace(microsecond=0)
    valid = occurrences(
        frequency=item.frequency,
        times=list(schedule.times),
        interval_hours=item.interval_hours,
        weekday=item.weekday,
        start_date=schedule.start_date,
        end_date=schedule.end_date,
        from_utc=due_at,
        to_utc=due_at + timedelta(seconds=1),
    )
    if due_at not in valid:
        raise ApiError(422, "invalid_dose_time", "This dose time is not part of the schedule")
    if due_at > now + FUTURE_TOLERANCE:
        raise ApiError(422, "dose_in_future", "This dose is not due yet")
    existing = (
        await session.execute(select(DoseLog).where(DoseLog.client_id == entry.client_id))
    ).scalar_one_or_none()
    if existing is not None:
        if existing.schedule_id != schedule.id:
            raise ApiError(409, "client_id_conflict", "This log id is already used")
        return existing, "duplicate"
    same_dose = (
        await session.execute(
            select(DoseLog).where(DoseLog.schedule_id == schedule.id, DoseLog.due_at == due_at)
        )
    ).scalar_one_or_none()
    if same_dose is not None:
        return same_dose, "duplicate"
    acted = min(aware(entry.acted_at), now) if entry.acted_at else now
    log = DoseLog(
        schedule_id=schedule.id,
        due_at=due_at,
        status=entry.status,
        acted_at=acted,
        client_id=entry.client_id,
    )
    session.add(log)
    await session.flush()
    return log, "created"


@router.get("", response_model=list[DoseResponse])
async def list_doses(
    request: Request,
    profile_id: UUID,
    from_date: date,
    to_date: date,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    limit: Annotated[int, Query(ge=1, le=2000)] = 1000,
) -> list[DoseResponse]:
    if to_date < from_date or (to_date - from_date).days > MAX_RANGE_DAYS:
        raise ApiError(422, "invalid_range", "Choose a range of at most 31 days")
    await get_readable_profile(session, user.id, profile_id)
    doses = await build_doses(session, profile_id, from_date, to_date, datetime.now(UTC))
    record_audit(session, request, user.id, "dose.list", "profile", profile_id)
    await session.commit()
    return doses[:limit]


@router.post("/logs", response_model=DoseLogResult, status_code=201)
async def create_log(
    body: DoseLogIn,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> DoseLogResult:
    now = datetime.now(UTC)
    log, result = await _record(session, user.id, body, now)
    user.last_synced_at = now
    record_audit(session, request, user.id, "dose.log", "dose_log", log.id)
    await session.commit()
    return DoseLogResult(client_id=body.client_id, result=result)


@router.post("/sync", response_model=DoseSyncResponse)
async def sync_logs(
    body: DoseSyncRequest,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> DoseSyncResponse:
    now = datetime.now(UTC)
    results: list[DoseLogResult] = []
    for entry in body.logs:
        try:
            async with session.begin_nested():
                log, result = await _record(session, user.id, entry, now)
            if result == "created":
                record_audit(session, request, user.id, "dose.log", "dose_log", log.id)
            results.append(DoseLogResult(client_id=entry.client_id, result=result))
        except ApiError as error:
            results.append(
                DoseLogResult(client_id=entry.client_id, result="rejected", code=error.code)
            )
    user.last_synced_at = now
    await session.commit()
    return DoseSyncResponse(results=results)

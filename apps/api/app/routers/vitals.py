from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.models.user import User
from app.models.vital import VITAL_UNITS, Vital
from app.schemas.common import Page
from app.schemas.vital import VitalCreate, VitalResponse, VitalType
from app.services.audit import record_audit
from app.services.dosing import local_to_utc
from app.services.profiles import get_owned_profile

router = APIRouter(prefix="/vitals", tags=["vitals"])


@router.get("", response_model=Page[VitalResponse])
async def list_vitals(
    request: Request,
    profile_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    type: VitalType | None = None,
    from_date: date | None = None,
    to_date: date | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
) -> Page[VitalResponse]:
    await get_owned_profile(session, user.id, profile_id)
    condition = [Vital.profile_id == profile_id, Vital.deleted_at.is_(None)]
    if type is not None:
        condition.append(Vital.type == type)
    if from_date is not None:
        condition.append(Vital.measured_at >= local_to_utc(from_date, time(0, 0)))
    if to_date is not None:
        condition.append(Vital.measured_at < local_to_utc(to_date + timedelta(days=1), time(0, 0)))
    count = select(func.count()).select_from(Vital).where(*condition)
    total = (await session.execute(count)).scalar_one()
    rows = await session.execute(
        select(Vital)
        .where(*condition)
        .order_by(Vital.measured_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    )
    record_audit(session, request, user.id, "vital.list", "profile", profile_id)
    await session.commit()
    return Page[VitalResponse](
        items=[VitalResponse.model_validate(row) for row in rows.scalars()],
        total=total,
        page=page,
        limit=limit,
    )


@router.post("", response_model=VitalResponse, status_code=201)
async def create_vital(
    body: VitalCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> VitalResponse:
    await get_owned_profile(session, user.id, body.profile_id)
    measured = body.measured_at or datetime.now(UTC)
    if measured.tzinfo is None:
        measured = measured.replace(tzinfo=UTC)
    vital = Vital(
        profile_id=body.profile_id,
        type=body.type,
        value_1=body.value_1,
        value_2=body.value_2,
        unit=VITAL_UNITS[body.type],
        measured_at=measured.astimezone(UTC),
    )
    session.add(vital)
    await session.flush()
    record_audit(session, request, user.id, "vital.create", "vital", vital.id)
    await session.commit()
    await session.refresh(vital)
    return VitalResponse.model_validate(vital)


@router.delete("/{vital_id}", status_code=204)
async def delete_vital(
    vital_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    vital = await session.get(Vital, vital_id)
    if vital is None or vital.deleted_at is not None:
        raise ApiError(404, "vital_not_found", "This measurement does not exist")
    await get_owned_profile(session, user.id, vital.profile_id)
    vital.deleted_at = datetime.now(UTC)
    record_audit(session, request, user.id, "vital.delete", "vital", vital.id)
    await session.commit()
    return Response(status_code=204)

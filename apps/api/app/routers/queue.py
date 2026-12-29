from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.core.ratelimit import sensitive_limiter
from app.models.clinic import Appointment, Professional, QueueToken
from app.models.profile import Profile
from app.models.user import User
from app.schemas.clinic import (
    AppointmentCreate,
    AppointmentResponse,
    AppointmentUpdate,
    QueueNextRequest,
    QueueNextResponse,
    QueueTodayResponse,
    QueueTokenCreate,
    QueueTokenResponse,
    QueueTokenUpdate,
)
from app.services.access import aware
from app.services.audit import record_audit
from app.services.clinic import (
    estimated_wait,
    get_clinic,
    profile_owner_id,
    queue_position,
    require_staff,
    staff_role,
)
from app.services.dosing import karachi_today
from app.services.profiles import get_owned_profile
from app.services.push import send_push
from app.services.realtime import broadcast_queue

router = APIRouter(tags=["queue"])


async def _validate_professional_at_clinic(
    session: AsyncSession, clinic_id: UUID, professional_id: UUID | None
) -> None:
    if professional_id is None:
        return
    professional = await session.get(Professional, professional_id)
    if professional is None or professional.status != "verified":
        raise ApiError(422, "professional_not_verified", "This professional is not verified")
    if await staff_role(session, clinic_id, professional.user_id) is None:
        raise ApiError(
            422, "professional_not_at_clinic", "This professional does not work at this clinic"
        )


async def _appointment_out(
    session: AsyncSession, row: Appointment, include_patient_name: bool = False
) -> AppointmentResponse:
    patient_name = None
    if include_patient_name:
        profile = await session.get(Profile, row.profile_id)
        patient_name = profile.name if profile is not None else None
    return AppointmentResponse(
        id=row.id,
        clinic_id=row.clinic_id,
        profile_id=row.profile_id,
        professional_id=row.professional_id,
        starts_at=aware(row.starts_at),
        status=row.status,
        reason=row.reason,
        patient_name=patient_name,
        created_at=aware(row.created_at),
    )


@router.post("/appointments", response_model=AppointmentResponse, status_code=201)
async def create_appointment(
    body: AppointmentCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AppointmentResponse:
    sensitive_limiter.check(user.id)
    await get_owned_profile(session, user.id, body.profile_id)
    await get_clinic(session, body.clinic_id)
    await _validate_professional_at_clinic(session, body.clinic_id, body.professional_id)
    appointment = Appointment(**body.model_dump())
    session.add(appointment)
    await session.flush()
    record_audit(session, request, user.id, "appointment.create", "clinic", body.clinic_id)
    await session.commit()
    await session.refresh(appointment)
    return await _appointment_out(session, appointment)


@router.get("/appointments", response_model=list[AppointmentResponse])
async def list_appointments(
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    clinic_id: Annotated[UUID | None, Query()] = None,
) -> list[AppointmentResponse]:
    if clinic_id is not None:
        await require_staff(session, clinic_id, user.id)
        query = select(Appointment).where(Appointment.clinic_id == clinic_id)
        record_audit(session, request, user.id, "appointment.list_clinic", "clinic", clinic_id)
    else:
        query = (
            select(Appointment)
            .join(Profile, Profile.id == Appointment.profile_id)
            .where(Profile.owner_user_id == user.id, Profile.deleted_at.is_(None))
        )
    rows = (await session.execute(query.order_by(Appointment.starts_at))).scalars().all()
    result = [await _appointment_out(session, row, clinic_id is not None) for row in rows]
    await session.commit()
    return result


@router.patch("/appointments/{appointment_id}", response_model=AppointmentResponse)
async def update_appointment(
    appointment_id: UUID,
    body: AppointmentUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AppointmentResponse:
    appointment = await session.get(Appointment, appointment_id)
    if appointment is None:
        raise ApiError(404, "appointment_not_found", "This appointment does not exist")
    owner_id = await profile_owner_id(session, appointment.profile_id)
    is_staff = await staff_role(session, appointment.clinic_id, user.id) is not None
    if owner_id == user.id:
        if body.status != "cancelled":
            raise ApiError(
                403, "appointment_status_forbidden", "You can only cancel your appointment"
            )
    elif not is_staff:
        raise ApiError(404, "appointment_not_found", "This appointment does not exist")
    appointment.status = body.status
    record_audit(session, request, user.id, "appointment.update", "clinic", appointment.clinic_id)
    await session.commit()
    await session.refresh(appointment)
    return await _appointment_out(session, appointment, is_staff)


async def _token_response(session: AsyncSession, token: QueueToken) -> QueueTokenResponse:
    position = await queue_position(session, token)
    return QueueTokenResponse(
        id=token.id,
        clinic_id=token.clinic_id,
        professional_id=token.professional_id,
        profile_id=token.profile_id,
        date=token.date,
        number=token.number,
        status=token.status,
        position=position,
        estimated_wait_minutes=await estimated_wait(session, token.clinic_id, position),
        called_at=aware(token.called_at) if token.called_at else None,
        done_at=aware(token.done_at) if token.done_at else None,
        created_at=aware(token.created_at),
    )


async def _today_tokens(session: AsyncSession, clinic_id: UUID) -> list[QueueToken]:
    return list(
        (
            await session.execute(
                select(QueueToken)
                .where(QueueToken.clinic_id == clinic_id, QueueToken.date == karachi_today())
                .order_by(QueueToken.number)
            )
        )
        .scalars()
        .all()
    )


async def _broadcast(session: AsyncSession, clinic_id: UUID) -> tuple[int | None, int]:
    tokens = await _today_tokens(session, clinic_id)
    called = [token.number for token in tokens if token.status == "called"]
    waiting = sum(1 for token in tokens if token.status == "waiting")
    current = max(called) if called else None
    await broadcast_queue(clinic_id, current, waiting)
    return current, waiting


@router.post("/queue/tokens", response_model=QueueTokenResponse, status_code=201)
async def create_token(
    body: QueueTokenCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> QueueTokenResponse:
    sensitive_limiter.check(user.id)
    await get_owned_profile(session, user.id, body.profile_id)
    await get_clinic(session, body.clinic_id)
    await _validate_professional_at_clinic(session, body.clinic_id, body.professional_id)
    today = karachi_today()
    active = (
        await session.execute(
            select(QueueToken).where(
                QueueToken.clinic_id == body.clinic_id,
                QueueToken.profile_id == body.profile_id,
                QueueToken.date == today,
                QueueToken.status.in_(("waiting", "called")),
            )
        )
    ).scalar_one_or_none()
    if active is not None:
        raise ApiError(409, "queue_token_active", "This profile already has an active token today")
    highest = (
        await session.execute(
            select(func.max(QueueToken.number)).where(
                QueueToken.clinic_id == body.clinic_id, QueueToken.date == today
            )
        )
    ).scalar_one()
    token = QueueToken(
        clinic_id=body.clinic_id,
        professional_id=body.professional_id,
        profile_id=body.profile_id,
        date=today,
        number=int(highest or 0) + 1,
    )
    session.add(token)
    try:
        await session.flush()
    except IntegrityError as error:
        await session.rollback()
        raise ApiError(
            409, "queue_token_active", "This profile already has an active token today"
        ) from error
    record_audit(session, request, user.id, "queue.token_create", "clinic", body.clinic_id)
    await session.commit()
    await session.refresh(token)
    await _broadcast(session, body.clinic_id)
    return await _token_response(session, token)


@router.get("/queue/clinics/{clinic_id}/today", response_model=QueueTodayResponse)
async def queue_today(
    clinic_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> QueueTodayResponse:
    await get_clinic(session, clinic_id)
    tokens = await _today_tokens(session, clinic_id)
    called = [token.number for token in tokens if token.status == "called"]
    return QueueTodayResponse(
        clinic_id=clinic_id,
        date=karachi_today(),
        current_number=max(called) if called else None,
        waiting_count=sum(1 for token in tokens if token.status == "waiting"),
        tokens=[{"number": token.number, "status": token.status} for token in tokens],
    )


@router.get("/queue/tokens/mine", response_model=list[QueueTokenResponse])
async def my_tokens(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[QueueTokenResponse]:
    rows = (
        (
            await session.execute(
                select(QueueToken)
                .join(Profile, Profile.id == QueueToken.profile_id)
                .where(
                    Profile.owner_user_id == user.id,
                    Profile.deleted_at.is_(None),
                    QueueToken.date == karachi_today(),
                )
                .order_by(QueueToken.created_at.desc())
            )
        )
        .scalars()
        .all()
    )
    return [await _token_response(session, row) for row in rows]


@router.post("/queue/next", response_model=QueueNextResponse)
async def queue_next(
    body: QueueNextRequest,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> QueueNextResponse:
    await require_staff(session, body.clinic_id, user.id)
    tokens = await _today_tokens(session, body.clinic_id)
    now = datetime.now(UTC)
    for token in tokens:
        if token.status == "called":
            token.status = "done"
            token.done_at = now
    waiting = [token for token in tokens if token.status == "waiting"]
    called_token: QueueToken | None = None
    if waiting:
        called_token = waiting[0]
        called_token.status = "called"
        called_token.called_at = now
    record_audit(session, request, user.id, "queue.next", "clinic", body.clinic_id)
    await session.commit()
    current, waiting_count = await _broadcast(session, body.clinic_id)
    if called_token is not None:
        upcoming = waiting[1:4]
        for token in upcoming:
            owner_id = await profile_owner_id(session, token.profile_id)
            if owner_id is not None:
                await send_push(session, owner_id, "Your turn is near", "queue_turn")
    return QueueNextResponse(
        clinic_id=body.clinic_id,
        date=karachi_today(),
        current_number=current,
        waiting_count=waiting_count,
        called_token_id=called_token.id if called_token else None,
    )


@router.patch("/queue/tokens/{token_id}", response_model=QueueTokenResponse)
async def update_token(
    token_id: UUID,
    body: QueueTokenUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> QueueTokenResponse:
    token = await session.get(QueueToken, token_id)
    if token is None:
        raise ApiError(404, "queue_token_not_found", "This token does not exist")
    owner_id = await profile_owner_id(session, token.profile_id)
    is_staff = await staff_role(session, token.clinic_id, user.id) is not None
    if owner_id == user.id and not is_staff:
        if body.status != "cancelled":
            raise ApiError(403, "queue_status_forbidden", "You can only cancel your token")
    elif not is_staff:
        raise ApiError(404, "queue_token_not_found", "This token does not exist")
    now = datetime.now(UTC)
    token.status = body.status
    if body.status == "called":
        token.called_at = now
    if body.status in ("done", "skipped", "cancelled"):
        token.done_at = now
    record_audit(session, request, user.id, "queue.token_update", "clinic", token.clinic_id)
    await session.commit()
    await session.refresh(token)
    await _broadcast(session, token.clinic_id)
    return await _token_response(session, token)

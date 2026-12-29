from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.models.document import Document
from app.models.medicine import DoseSchedule, Prescription, PrescriptionItem
from app.models.user import User
from app.schemas.common import Page
from app.schemas.medicine import ItemFields, ItemUpdate, PrescriptionCreate, PrescriptionResponse
from app.services.access import get_readable_profile
from app.services.audit import record_audit
from app.services.dosing import end_date_for
from app.services.duplicates import check_duplicates
from app.services.extraction import latest_extraction
from app.services.followups import schedule_followups
from app.services.medicines import (
    build_item,
    build_schedule,
    load_prescriptions,
    now_utc,
    to_fields,
    today_karachi,
)
from app.services.profiles import get_owned_profile

router = APIRouter(prefix="/prescriptions", tags=["prescriptions"])


async def _owned_prescription(
    session: AsyncSession, user_id: UUID, prescription_id: UUID
) -> Prescription:
    prescription = await session.get(Prescription, prescription_id)
    if prescription is None or prescription.deleted_at is not None:
        raise ApiError(404, "prescription_not_found", "This medicine does not exist")
    await get_owned_profile(session, user_id, prescription.profile_id)
    return prescription


@router.get("", response_model=Page[PrescriptionResponse])
async def list_prescriptions(
    request: Request,
    profile_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> Page[PrescriptionResponse]:
    await get_readable_profile(session, user.id, profile_id)
    condition = (Prescription.profile_id == profile_id, Prescription.deleted_at.is_(None))
    total = (
        await session.execute(select(func.count()).select_from(Prescription).where(*condition))
    ).scalar_one()
    ids = (
        (
            await session.execute(
                select(Prescription.id)
                .where(*condition)
                .order_by(Prescription.created_at.desc())
                .offset((page - 1) * limit)
                .limit(limit)
            )
        )
        .scalars()
        .all()
    )
    record_audit(session, request, user.id, "prescription.list", "profile", profile_id)
    await session.commit()
    return Page[PrescriptionResponse](
        items=await load_prescriptions(session, list(ids)), total=total, page=page, limit=limit
    )


@router.post("", response_model=PrescriptionResponse, status_code=201)
async def create_prescription(
    body: PrescriptionCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PrescriptionResponse:
    await get_owned_profile(session, user.id, body.profile_id)
    duplicate_alerts = (
        await check_duplicates(session, body.profile_id, [item.name for item in body.items])
    ).alerts
    source = "manual"
    if body.document_id is not None:
        if not body.confirmed or not all(item.all_fields_confirmed() for item in body.items):
            raise ApiError(
                422,
                "confirmation_required",
                "Confirm every field of each medicine against the paper first",
            )
        document = await session.get(Document, body.document_id)
        if (
            document is None
            or document.deleted_at is not None
            or document.profile_id != body.profile_id
        ):
            raise ApiError(404, "document_not_found", "This document does not exist")
        extraction = await latest_extraction(session, document.id)
        if extraction is None or extraction.status != "done":
            raise ApiError(409, "extraction_not_ready", "This document has not been read yet")
        source = "ai"
    prescription = Prescription(
        profile_id=body.profile_id,
        document_id=body.document_id,
        source=source,
        verification_status="unverified",
    )
    session.add(prescription)
    await session.flush()
    now = now_utc()
    today = today_karachi()
    for fields in body.items:
        item = build_item(prescription.id, fields, now)
        session.add(item)
        await session.flush()
        session.add(build_schedule(item.id, fields, today))
    if any(fields.frequency != "as_needed" for fields in body.items):
        schedule_followups(session, prescription, today)
    record_audit(session, request, user.id, "prescription.create", "prescription", prescription.id)
    await session.commit()
    created = (await load_prescriptions(session, [prescription.id]))[0]
    created.duplicate_alerts = duplicate_alerts
    return created


@router.get("/{prescription_id}", response_model=PrescriptionResponse)
async def read_prescription(
    prescription_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PrescriptionResponse:
    prescription = await _owned_prescription(session, user.id, prescription_id)
    record_audit(session, request, user.id, "prescription.read", "prescription", prescription.id)
    await session.commit()
    return (await load_prescriptions(session, [prescription.id]))[0]


@router.patch("/{prescription_id}/items/{item_id}", response_model=PrescriptionResponse)
async def update_item(
    prescription_id: UUID,
    item_id: UUID,
    body: ItemUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PrescriptionResponse:
    prescription = await _owned_prescription(session, user.id, prescription_id)
    item = await session.get(PrescriptionItem, item_id)
    if item is None or item.deleted_at is not None or item.prescription_id != prescription.id:
        raise ApiError(404, "prescription_not_found", "This medicine does not exist")
    schedule = (
        await session.execute(select(DoseSchedule).where(DoseSchedule.item_id == item.id))
    ).scalar_one()
    merged = to_fields(item, schedule).model_dump()
    changes = body.model_dump(exclude_unset=True)
    active = changes.pop("active", None)
    merged.update(changes)
    try:
        fields = ItemFields.model_validate(merged)
    except ValidationError as error:
        raise ApiError(422, "validation_error", "The request data is not valid") from error
    item.name = fields.name
    item.strength = fields.strength
    item.frequency = fields.frequency
    item.interval_hours = fields.interval_hours
    item.weekday = fields.weekday
    item.timing = fields.timing
    item.duration_days = fields.duration_days
    item.quantity = fields.quantity
    start = fields.start_date or schedule.start_date
    schedule.times = sorted(fields.times)
    schedule.start_date = start
    schedule.end_date = end_date_for(start, fields.duration_days)
    if active is not None:
        schedule.active = active
    item.confirmed_at = datetime.now(UTC)
    if prescription.source == "ai":
        prescription.verification_status = "unverified"
    record_audit(session, request, user.id, "prescription.update", "prescription", prescription.id)
    await session.commit()
    return (await load_prescriptions(session, [prescription.id]))[0]


@router.delete("/{prescription_id}", status_code=204)
async def delete_prescription(
    prescription_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    prescription = await _owned_prescription(session, user.id, prescription_id)
    now = datetime.now(UTC)
    prescription.deleted_at = now
    items = (
        (
            await session.execute(
                select(PrescriptionItem).where(PrescriptionItem.prescription_id == prescription.id)
            )
        )
        .scalars()
        .all()
    )
    for item in items:
        item.deleted_at = now
        for schedule in (
            (await session.execute(select(DoseSchedule).where(DoseSchedule.item_id == item.id)))
            .scalars()
            .all()
        ):
            schedule.active = False
    record_audit(session, request, user.id, "prescription.delete", "prescription", prescription.id)
    await session.commit()
    return Response(status_code=204)


@router.post("/{prescription_id}/submit-review", response_model=PrescriptionResponse)
async def submit_review(
    prescription_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PrescriptionResponse:
    prescription = await _owned_prescription(session, user.id, prescription_id)
    if prescription.verification_status == "verified":
        raise ApiError(409, "already_verified", "This medicine is already pharmacist-checked")
    if prescription.review_requested_at is None:
        prescription.review_requested_at = datetime.now(UTC)
    record_audit(
        session, request, user.id, "prescription.submit_review", "prescription", prescription.id
    )
    await session.commit()
    return (await load_prescriptions(session, [prescription.id]))[0]


@router.post("/{prescription_id}/confirm", response_model=PrescriptionResponse)
async def confirm_prescription(
    prescription_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PrescriptionResponse:
    prescription = await _owned_prescription(session, user.id, prescription_id)
    items = (
        (
            await session.execute(
                select(PrescriptionItem).where(
                    PrescriptionItem.prescription_id == prescription.id,
                    PrescriptionItem.deleted_at.is_(None),
                )
            )
        )
        .scalars()
        .all()
    )
    now = datetime.now(UTC)
    for item in items:
        if item.confirmed_at is None:
            item.confirmed_at = now
    record_audit(session, request, user.id, "prescription.confirm", "prescription", prescription.id)
    await session.commit()
    return (await load_prescriptions(session, [prescription.id]))[0]

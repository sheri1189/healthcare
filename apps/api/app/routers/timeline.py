from datetime import time
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.permissions import get_current_user
from app.models.document import Document
from app.models.medicine import Prescription, PrescriptionItem
from app.models.user import User
from app.models.vital import Vital
from app.schemas.common import Page
from app.schemas.timeline import TimelineEvent
from app.services.audit import record_audit
from app.services.dose_list import aware
from app.services.dosing import local_to_utc
from app.services.profiles import get_owned_profile

router = APIRouter(prefix="/timeline", tags=["timeline"])


def _format_number(value: float) -> str:
    return str(int(value)) if float(value).is_integer() else f"{value:g}"


def _vital_detail(vital: Vital) -> str:
    first = _format_number(vital.value_1)
    if vital.value_2 is None:
        return f"{first} {vital.unit}"
    return f"{first}/{_format_number(vital.value_2)} {vital.unit}"


@router.get("", response_model=Page[TimelineEvent])
async def list_timeline(
    request: Request,
    profile_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    q: Annotated[str | None, Query(max_length=100)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
) -> Page[TimelineEvent]:
    await get_owned_profile(session, user.id, profile_id)
    window = 500 if q else page * limit
    events: list[TimelineEvent] = []

    documents = (
        (
            await session.execute(
                select(Document)
                .where(Document.profile_id == profile_id, Document.deleted_at.is_(None))
                .order_by(Document.created_at.desc())
                .limit(window)
            )
        )
        .scalars()
        .all()
    )
    for document in documents:
        taken = document.taken_on
        moment = (
            local_to_utc(taken, time(12, 0)) if taken is not None else aware(document.created_at)
        )
        events.append(
            TimelineEvent(
                kind="document",
                id=document.id,
                occurred_at=moment,
                title=document.type,
                detail=None,
                ref_id=document.id,
            )
        )

    vitals = (
        (
            await session.execute(
                select(Vital)
                .where(Vital.profile_id == profile_id, Vital.deleted_at.is_(None))
                .order_by(Vital.measured_at.desc())
                .limit(window)
            )
        )
        .scalars()
        .all()
    )
    for vital in vitals:
        events.append(
            TimelineEvent(
                kind="vital",
                id=vital.id,
                occurred_at=aware(vital.measured_at),
                title=vital.type,
                detail=_vital_detail(vital),
                ref_id=None,
            )
        )

    prescriptions = (
        (
            await session.execute(
                select(Prescription)
                .where(Prescription.profile_id == profile_id, Prescription.deleted_at.is_(None))
                .order_by(Prescription.created_at.desc())
                .limit(window)
            )
        )
        .scalars()
        .all()
    )
    for prescription in prescriptions:
        names = (
            (
                await session.execute(
                    select(PrescriptionItem.name)
                    .where(
                        PrescriptionItem.prescription_id == prescription.id,
                        PrescriptionItem.deleted_at.is_(None),
                    )
                    .order_by(PrescriptionItem.created_at)
                )
            )
            .scalars()
            .all()
        )
        events.append(
            TimelineEvent(
                kind="medicine",
                id=prescription.id,
                occurred_at=aware(prescription.created_at),
                title=prescription.source,
                detail=", ".join(names) if names else None,
                ref_id=prescription.id,
            )
        )

    events.sort(key=lambda event: event.occurred_at, reverse=True)
    if q:
        needle = q.strip().lower()
        events = [
            event
            for event in events
            if needle in event.kind.lower()
            or needle in event.title.lower()
            or needle in (event.detail or "").lower()
        ]

    total = len(events) if q else 0
    for model in () if q else (Document, Vital, Prescription):
        total += (
            await session.execute(
                select(func.count())
                .select_from(model)
                .where(model.profile_id == profile_id, model.deleted_at.is_(None))
            )
        ).scalar_one()

    record_audit(session, request, user.id, "timeline.list", "profile", profile_id)
    await session.commit()
    start = (page - 1) * limit
    return Page[TimelineEvent](
        items=events[start : start + limit], total=total, page=page, limit=limit
    )

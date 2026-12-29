import logging
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any, cast
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.pagination import LimitParam, PageParam, paginate
from app.core.permissions import get_current_user
from app.models.document import Document
from app.models.medicine import DoseSchedule, Prescription, PrescriptionItem
from app.models.network import PharmacistReview
from app.models.profile import Profile
from app.models.user import User
from app.schemas.medicine import Frequency, Timing
from app.schemas.pharmacist import (
    PharmacistAnalytics,
    PharmacistHistoryEntry,
    PharmacistQueueEntry,
    PharmacistReviewCreate,
    PharmacistReviewResponse,
    QueueItemFields,
    ReviewDecision,
    ReviewsPerDay,
)
from app.services.access import aware
from app.services.audit import record_audit
from app.services.clinic import day_bounds, require_verified_professional
from app.services.dosing import KARACHI, end_date_for, karachi_today
from app.services.push import send_push
from app.services.storage import SIGNED_URL_SECONDS, FileStore, get_file_store

logger = logging.getLogger("shifora.pharmacist")

router = APIRouter(tags=["pharmacist"])


def _queued_conditions() -> tuple[Any, ...]:
    return (
        Prescription.review_requested_at.is_not(None),
        Prescription.verification_status == "unverified",
        Prescription.deleted_at.is_(None),
    )


async def _items_by_prescription(
    session: AsyncSession, prescription_ids: list[UUID]
) -> dict[UUID, list[QueueItemFields]]:
    grouped: dict[UUID, list[QueueItemFields]] = {value: [] for value in prescription_ids}
    if not prescription_ids:
        return grouped
    rows = (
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
    for row in rows:
        grouped[row.prescription_id].append(
            QueueItemFields(
                id=row.id,
                name=row.name,
                strength=row.strength,
                frequency=cast(Frequency, row.frequency),
                interval_hours=row.interval_hours,
                weekday=row.weekday,
                timing=cast(Timing | None, row.timing),
                duration_days=row.duration_days,
                quantity=row.quantity,
                confirmed_at=aware(row.confirmed_at) if row.confirmed_at else None,
            )
        )
    return grouped


async def _documents_by_id(session: AsyncSession, document_ids: list[UUID]) -> dict[UUID, Document]:
    if not document_ids:
        return {}
    rows = (
        (
            await session.execute(
                select(Document).where(Document.id.in_(document_ids), Document.deleted_at.is_(None))
            )
        )
        .scalars()
        .all()
    )
    return {row.id: row for row in rows}


async def _image_url(store: FileStore, document: Document | None) -> str | None:
    if document is None:
        return None
    return await store.signed_url(document.file_path, SIGNED_URL_SECONDS)


@router.get("/pharmacist/queue", response_model=list[PharmacistQueueEntry])
async def pharmacist_queue(
    request: Request,
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    store: Annotated[FileStore, Depends(get_file_store)],
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[PharmacistQueueEntry]:
    await require_verified_professional(session, user.id, "pharmacist")
    prescriptions: list[Prescription] = await paginate(
        session,
        select(Prescription)
        .where(*_queued_conditions())
        .order_by(Prescription.review_requested_at, Prescription.created_at),
        page,
        limit,
        response,
    )
    items = await _items_by_prescription(session, [row.id for row in prescriptions])
    documents = await _documents_by_id(
        session, [row.document_id for row in prescriptions if row.document_id is not None]
    )
    entries: list[PharmacistQueueEntry] = []
    for row in prescriptions:
        document = documents.get(row.document_id) if row.document_id is not None else None
        url = await _image_url(store, document)
        assert row.review_requested_at is not None
        entries.append(
            PharmacistQueueEntry(
                id=row.id,
                prescription_id=row.id,
                document_id=row.document_id,
                document_image_url=url,
                image_url=url,
                is_sample=document.is_sample if document is not None else False,
                review_requested_at=aware(row.review_requested_at),
                claimed=row.claimed_by is not None,
                claimed_by_me=row.claimed_by == user.id,
                claimed_at=aware(row.claimed_at) if row.claimed_at else None,
                items=items[row.id],
            )
        )
    record_audit(session, request, user.id, "pharmacist.queue", "prescription", None)
    await session.commit()
    return entries


@router.post("/pharmacist/queue/{prescription_id}/claim", response_model=PharmacistQueueEntry)
async def claim_queue_item(
    prescription_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    store: Annotated[FileStore, Depends(get_file_store)],
) -> PharmacistQueueEntry:
    await require_verified_professional(session, user.id, "pharmacist")
    prescription = (
        await session.execute(
            select(Prescription).where(Prescription.id == prescription_id).with_for_update()
        )
    ).scalar_one_or_none()
    if prescription is None or prescription.deleted_at is not None:
        raise ApiError(404, "prescription_not_found", "This medicine does not exist")
    if prescription.review_requested_at is None or prescription.verification_status != "unverified":
        raise ApiError(409, "not_in_review_queue", "This medicine is not waiting for a check")
    if prescription.claimed_by is not None and prescription.claimed_by != user.id:
        raise ApiError(409, "already_claimed", "Another pharmacist is checking this medicine")
    if prescription.claimed_by is None:
        prescription.claimed_by = user.id
        prescription.claimed_at = datetime.now(UTC)
    items = await _items_by_prescription(session, [prescription.id])
    documents = await _documents_by_id(
        session, [prescription.document_id] if prescription.document_id is not None else []
    )
    document = documents.get(prescription.document_id) if prescription.document_id else None
    url = await _image_url(store, document)
    record_audit(session, request, user.id, "pharmacist.claim", "prescription", prescription.id)
    entry = PharmacistQueueEntry(
        id=prescription.id,
        prescription_id=prescription.id,
        document_id=prescription.document_id,
        document_image_url=url,
        image_url=url,
        is_sample=document.is_sample if document is not None else False,
        review_requested_at=aware(prescription.review_requested_at),
        claimed=True,
        claimed_by_me=True,
        claimed_at=aware(prescription.claimed_at) if prescription.claimed_at else None,
        items=items[prescription.id],
    )
    await session.commit()
    return entry


@router.post("/pharmacist/reviews", response_model=PharmacistReviewResponse, status_code=201)
async def create_review(
    body: PharmacistReviewCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PharmacistReviewResponse:
    await require_verified_professional(session, user.id, "pharmacist")
    if body.decision == "correct" and not body.changes:
        raise ApiError(422, "changes_required", "A correction needs at least one change")
    if body.decision != "correct" and body.changes:
        raise ApiError(422, "changes_not_allowed", "Only a correction can include changes")
    prescription = (
        await session.execute(
            select(Prescription).where(Prescription.id == body.prescription_id).with_for_update()
        )
    ).scalar_one_or_none()
    if prescription is None or prescription.deleted_at is not None:
        raise ApiError(404, "prescription_not_found", "This medicine does not exist")
    if prescription.review_requested_at is None or prescription.verification_status != "unverified":
        raise ApiError(409, "not_in_review_queue", "This medicine is not waiting for a check")
    if prescription.claimed_by is not None and prescription.claimed_by != user.id:
        raise ApiError(409, "already_claimed", "Another pharmacist is checking this medicine")
    changes_json: list[dict[str, Any]] = []
    if body.decision == "correct":
        item_ids = [change.item_id for change in body.changes]
        if len(set(item_ids)) != len(item_ids):
            raise ApiError(422, "duplicate_change", "Each medicine can be corrected once")
        rows = (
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
        by_id = {row.id: row for row in rows}
        if any(item_id not in by_id for item_id in item_ids):
            raise ApiError(
                422, "unknown_item", "A corrected medicine does not belong to this prescription"
            )
        now = datetime.now(UTC)
        for change in body.changes:
            item = by_id[change.item_id]
            provided = change.model_dump(exclude_unset=True)
            provided.pop("item_id", None)
            before = {field: getattr(item, field) for field in provided}
            for field, value in provided.items():
                setattr(item, field, value)
            item.confirmed_at = now
            if "duration_days" in provided:
                schedules = (
                    (
                        await session.execute(
                            select(DoseSchedule).where(DoseSchedule.item_id == item.id)
                        )
                    )
                    .scalars()
                    .all()
                )
                for schedule in schedules:
                    schedule.end_date = end_date_for(schedule.start_date, change.duration_days)
            changes_json.append(
                {"item_id": str(change.item_id), "before": before, "after": provided}
            )
    if body.decision in ("approve", "correct"):
        prescription.verification_status = "verified"
    prescription.review_requested_at = None
    prescription.claimed_by = None
    prescription.claimed_at = None
    reviewed_at = datetime.now(UTC)
    review = PharmacistReview(
        prescription_id=prescription.id,
        pharmacist_id=user.id,
        decision=body.decision,
        changes_json=changes_json,
        note=body.note,
        reviewed_at=reviewed_at,
    )
    session.add(review)
    await session.flush()
    record_audit(session, request, user.id, "pharmacist.review", "prescription", prescription.id)
    profile = await session.get(Profile, prescription.profile_id)
    owner_id = profile.owner_user_id if profile is not None else None
    response = PharmacistReviewResponse(
        id=review.id,
        prescription_id=prescription.id,
        decision=body.decision,
        changes=changes_json,
        note=body.note,
        reviewed_at=reviewed_at,
    )
    await session.commit()
    if owner_id is not None:
        try:
            await send_push(session, owner_id, "You have an update", "pharmacist_review")
        except Exception:
            logger.warning("pharmacist review push failed")
    return response


@router.get("/pharmacist/history", response_model=list[PharmacistHistoryEntry])
async def pharmacist_history(
    request: Request,
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    store: Annotated[FileStore, Depends(get_file_store)],
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[PharmacistHistoryEntry]:
    await require_verified_professional(session, user.id, "pharmacist")
    reviews: list[PharmacistReview] = await paginate(
        session,
        select(PharmacistReview)
        .where(PharmacistReview.pharmacist_id == user.id)
        .order_by(PharmacistReview.reviewed_at.desc(), PharmacistReview.created_at.desc()),
        page,
        limit,
        response,
    )
    prescription_ids = list({row.prescription_id for row in reviews})
    prescriptions = (
        (await session.execute(select(Prescription).where(Prescription.id.in_(prescription_ids))))
        .scalars()
        .all()
        if prescription_ids
        else []
    )
    by_prescription = {row.id: row for row in prescriptions}
    items = await _items_by_prescription(session, prescription_ids)
    documents = await _documents_by_id(
        session, [row.document_id for row in prescriptions if row.document_id is not None]
    )
    entries: list[PharmacistHistoryEntry] = []
    for review in reviews:
        prescription = by_prescription.get(review.prescription_id)
        document = (
            documents.get(prescription.document_id)
            if prescription is not None and prescription.document_id is not None
            else None
        )
        url = await _image_url(store, document)
        entries.append(
            PharmacistHistoryEntry(
                id=review.id,
                prescription_id=review.prescription_id,
                decision=cast(ReviewDecision, review.decision),
                changes=list(review.changes_json or []),
                note=review.note,
                reviewed_at=aware(review.reviewed_at),
                document_id=prescription.document_id if prescription is not None else None,
                document_image_url=url,
                image_url=url,
                is_sample=document.is_sample if document is not None else False,
                review_requested_at=(
                    aware(prescription.review_requested_at)
                    if prescription is not None and prescription.review_requested_at is not None
                    else None
                ),
                items=items.get(review.prescription_id, []),
            )
        )
    record_audit(session, request, user.id, "pharmacist.history", "pharmacist_review", None)
    await session.commit()
    return entries


@router.get("/analytics/pharmacist", response_model=PharmacistAnalytics)
async def pharmacist_analytics(
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PharmacistAnalytics:
    await require_verified_professional(session, user.id, "pharmacist")
    queue_size = (
        await session.execute(
            select(func.count()).select_from(Prescription).where(*_queued_conditions())
        )
    ).scalar_one()
    oldest = (
        await session.execute(
            select(func.min(Prescription.review_requested_at)).where(*_queued_conditions())
        )
    ).scalar_one()
    now = datetime.now(UTC)
    oldest_waiting = (
        round(max((now - aware(oldest)).total_seconds(), 0) / 60, 1) if oldest is not None else None
    )
    today = karachi_today(now)
    today_start, today_end = day_bounds(today)
    verified_today = (
        await session.execute(
            select(func.count())
            .select_from(PharmacistReview)
            .where(
                PharmacistReview.pharmacist_id == user.id,
                PharmacistReview.decision.in_(("approve", "correct")),
                PharmacistReview.reviewed_at >= today_start,
                PharmacistReview.reviewed_at < today_end,
            )
        )
    ).scalar_one()
    first_day = today - timedelta(days=13)
    range_start, _ = day_bounds(first_day)
    reviewed = (
        (
            await session.execute(
                select(PharmacistReview.reviewed_at).where(
                    PharmacistReview.pharmacist_id == user.id,
                    PharmacistReview.reviewed_at >= range_start,
                    PharmacistReview.reviewed_at < today_end,
                )
            )
        )
        .scalars()
        .all()
    )
    counts = {first_day + timedelta(days=offset): 0 for offset in range(14)}
    for value in reviewed:
        day = aware(value).astimezone(KARACHI).date()
        if day in counts:
            counts[day] += 1
    record_audit(session, request, user.id, "analytics.pharmacist", "pharmacist_review", None)
    await session.commit()
    return PharmacistAnalytics(
        queue_size=int(queue_size),
        oldest_waiting_minutes=oldest_waiting,
        verified_today=int(verified_today),
        reviews_per_day=[ReviewsPerDay(date=day, count=counts[day]) for day in sorted(counts)],
    )

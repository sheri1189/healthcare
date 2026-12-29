from datetime import timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import and_, exists, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.db import get_session
from app.core.errors import ApiError
from app.core.pagination import LimitParam, PageParam, paginate
from app.core.permissions import get_current_user
from app.core.ratelimit import blood_request_limiter
from app.models.network import BLOOD_GROUPS, BloodRequest, Donor, DonorBlock, DonorReport
from app.models.user import User
from app.schemas.network import (
    BloodRequestCreate,
    BloodRequestResponse,
    BloodRequestUpdate,
    DonorBlockResponse,
    DonorReportCreate,
    DonorReportResponse,
    DonorResponse,
    DonorUpsert,
)
from app.services.audit import record_audit
from app.services.dosing import karachi_today
from app.services.push import send_push

router = APIRouter(tags=["donors"])


async def _own_donor(session: AsyncSession, user_id: UUID) -> Donor | None:
    return (
        await session.execute(select(Donor).where(Donor.user_id == user_id))
    ).scalar_one_or_none()


async def _blocked_between(session: AsyncSession, first: UUID, second: UUID) -> bool:
    row = await session.execute(
        select(DonorBlock.id).where(
            or_(
                and_(DonorBlock.blocker_id == first, DonorBlock.blocked_id == second),
                and_(DonorBlock.blocker_id == second, DonorBlock.blocked_id == first),
            )
        )
    )
    return row.first() is not None


async def _blood_request_response(
    session: AsyncSession, blood_request: BloodRequest, reveal_phone: bool
) -> BloodRequestResponse:
    donor_phone: str | None = None
    if (
        reveal_phone
        and blood_request.status in ("accepted", "fulfilled")
        and blood_request.donor_id is not None
    ):
        donor_user = await session.get(User, blood_request.donor_id)
        donor_phone = donor_user.phone if donor_user is not None else None
    return BloodRequestResponse(
        id=blood_request.id,
        requester_id=blood_request.requester_id,
        donor_id=blood_request.donor_id,
        blood_group=blood_request.blood_group,
        city=blood_request.city,
        hospital=blood_request.hospital,
        status=blood_request.status,
        donor_phone=donor_phone,
        created_at=blood_request.created_at,
    )


@router.put("/donors/me", response_model=DonorResponse)
async def upsert_my_donor(
    body: DonorUpsert,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> DonorResponse:
    donor = await _own_donor(session, user.id)
    if donor is None:
        donor = Donor(user_id=user.id, **body.model_dump())
        session.add(donor)
        await session.flush()
    else:
        for field, value in body.model_dump().items():
            setattr(donor, field, value)
    record_audit(session, request, user.id, "donor.upsert", "donor", donor.id)
    await session.commit()
    await session.refresh(donor)
    return DonorResponse.model_validate(donor)


@router.get("/donors/me", response_model=DonorResponse)
async def my_donor(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> DonorResponse:
    donor = await _own_donor(session, user.id)
    if donor is None:
        raise ApiError(404, "donor_not_found", "You are not registered as a donor")
    return DonorResponse.model_validate(donor)


@router.delete("/donors/me", status_code=204)
async def delete_my_donor(
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    donor = await _own_donor(session, user.id)
    if donor is None:
        raise ApiError(404, "donor_not_found", "You are not registered as a donor")
    record_audit(session, request, user.id, "donor.delete", "donor", donor.id)
    await session.delete(donor)
    await session.commit()
    return Response(status_code=204)


@router.get("/donors/search", response_model=list[DonorResponse])
async def search_donors(
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    blood_group: Annotated[str | None, Query()] = None,
    city: Annotated[str | None, Query()] = None,
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[DonorResponse]:
    if blood_group is not None and blood_group not in BLOOD_GROUPS:
        raise ApiError(422, "invalid_blood_group", "Choose a valid blood group")
    cutoff = karachi_today() - timedelta(days=get_settings().donor_interval_days)
    blocked = exists(
        select(DonorBlock.id).where(
            or_(
                and_(DonorBlock.blocker_id == user.id, DonorBlock.blocked_id == Donor.user_id),
                and_(DonorBlock.blocker_id == Donor.user_id, DonorBlock.blocked_id == user.id),
            )
        )
    )
    query = (
        select(Donor)
        .join(User, User.id == Donor.user_id)
        .where(
            Donor.available.is_(True),
            Donor.user_id != user.id,
            or_(Donor.last_donated_on.is_(None), Donor.last_donated_on <= cutoff),
            User.deleted_at.is_(None),
            User.status != "suspended",
            ~blocked,
        )
    )
    if blood_group is not None:
        query = query.where(Donor.blood_group == blood_group)
    if city:
        query = query.where(func.lower(Donor.city) == city.strip().lower())
    rows: list[Donor] = await paginate(
        session, query.order_by(Donor.city, Donor.created_at), page, limit, response
    )
    return [DonorResponse.model_validate(row) for row in rows]


@router.post("/blood-requests", response_model=BloodRequestResponse, status_code=201)
async def create_blood_request(
    body: BloodRequestCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> BloodRequestResponse:
    blood_request_limiter.check(user.id)
    if body.donor_id == user.id:
        raise ApiError(422, "self_request", "You cannot request blood from yourself")
    donor = await _own_donor(session, body.donor_id)
    if donor is None:
        raise ApiError(404, "donor_not_found", "This donor does not exist")
    if not donor.available:
        raise ApiError(409, "donor_unavailable", "This donor is not available")
    if await _blocked_between(session, user.id, body.donor_id):
        raise ApiError(403, "blocked", "You cannot contact this donor")
    cutoff = karachi_today() - timedelta(days=get_settings().donor_interval_days)
    if donor.last_donated_on is not None and donor.last_donated_on > cutoff:
        raise ApiError(409, "donor_not_eligible", "This donor donated too recently")
    duplicate = (
        await session.execute(
            select(BloodRequest.id).where(
                BloodRequest.requester_id == user.id,
                BloodRequest.donor_id == body.donor_id,
                BloodRequest.status == "pending",
            )
        )
    ).first()
    if duplicate is not None:
        raise ApiError(409, "duplicate_request", "You already have a pending request to this donor")
    blood_request = BloodRequest(
        requester_id=user.id,
        donor_id=body.donor_id,
        blood_group=body.blood_group,
        city=body.city,
        hospital=body.hospital,
        status="pending",
    )
    session.add(blood_request)
    await session.flush()
    record_audit(
        session, request, user.id, "blood_request.create", "blood_request", blood_request.id
    )
    await session.commit()
    await session.refresh(blood_request)
    await send_push(session, body.donor_id, "You have an update", "blood_request")
    return await _blood_request_response(session, blood_request, reveal_phone=True)


@router.get("/blood-requests/mine", response_model=list[BloodRequestResponse])
async def my_blood_requests(
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[BloodRequestResponse]:
    rows: list[BloodRequest] = await paginate(
        session,
        select(BloodRequest)
        .where(BloodRequest.requester_id == user.id)
        .order_by(BloodRequest.created_at.desc()),
        page,
        limit,
        response,
    )
    return [await _blood_request_response(session, row, reveal_phone=True) for row in rows]


@router.get("/blood-requests/incoming", response_model=list[BloodRequestResponse])
async def incoming_blood_requests(
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[BloodRequestResponse]:
    rows: list[BloodRequest] = await paginate(
        session,
        select(BloodRequest)
        .where(BloodRequest.donor_id == user.id)
        .order_by(BloodRequest.created_at.desc()),
        page,
        limit,
        response,
    )
    return [await _blood_request_response(session, row, reveal_phone=False) for row in rows]


@router.patch("/blood-requests/{blood_request_id}", response_model=BloodRequestResponse)
async def update_blood_request(
    blood_request_id: UUID,
    body: BloodRequestUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> BloodRequestResponse:
    blood_request = await session.get(BloodRequest, blood_request_id)
    if blood_request is None:
        raise ApiError(404, "blood_request_not_found", "This blood request does not exist")
    is_requester = blood_request.requester_id == user.id
    is_donor = blood_request.donor_id == user.id
    if not is_requester and not is_donor:
        raise ApiError(403, "forbidden", "This blood request is not yours")
    if body.status in ("accepted", "declined") and not is_donor:
        raise ApiError(403, "forbidden", "Only the donor can accept or decline")
    if body.status == "cancelled" and not is_requester:
        raise ApiError(403, "forbidden", "Only the requester can cancel")
    if body.status == "fulfilled" and not is_requester:
        raise ApiError(403, "forbidden", "Only the requester can mark this fulfilled")
    allowed_from = {
        "accepted": ("pending",),
        "declined": ("pending",),
        "cancelled": ("pending", "accepted"),
        "fulfilled": ("accepted",),
    }
    if blood_request.status not in allowed_from[body.status]:
        raise ApiError(
            409, "invalid_transition", f"A {blood_request.status} request cannot be {body.status}"
        )
    blood_request.status = body.status
    record_audit(
        session,
        request,
        user.id,
        f"blood_request.{body.status}",
        "blood_request",
        blood_request.id,
    )
    await session.commit()
    await session.refresh(blood_request)
    if body.status == "accepted":
        await send_push(session, blood_request.requester_id, "You have an update", "blood_request")
    return await _blood_request_response(session, blood_request, reveal_phone=True)


@router.post("/donors/{user_id}/block", response_model=DonorBlockResponse)
async def block_donor(
    user_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> DonorBlockResponse:
    if user_id == user.id:
        raise ApiError(422, "self_block", "You cannot block yourself")
    target = await session.get(User, user_id)
    if target is None or target.deleted_at is not None:
        raise ApiError(404, "user_not_found", "This user does not exist")
    existing = (
        await session.execute(
            select(DonorBlock).where(
                DonorBlock.blocker_id == user.id, DonorBlock.blocked_id == user_id
            )
        )
    ).scalar_one_or_none()
    if existing is not None:
        return DonorBlockResponse.model_validate(existing)
    block = DonorBlock(blocker_id=user.id, blocked_id=user_id)
    session.add(block)
    await session.flush()
    record_audit(session, request, user.id, "donor.block", "donor_block", block.id)
    await session.commit()
    await session.refresh(block)
    return DonorBlockResponse.model_validate(block)


@router.post("/donors/{user_id}/report", response_model=DonorReportResponse, status_code=201)
async def report_donor(
    user_id: UUID,
    body: DonorReportCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> DonorReportResponse:
    if user_id == user.id:
        raise ApiError(422, "self_report", "You cannot report yourself")
    target = await session.get(User, user_id)
    if target is None or target.deleted_at is not None:
        raise ApiError(404, "user_not_found", "This user does not exist")
    report = DonorReport(reporter_id=user.id, reported_id=user_id, reason=body.reason)
    session.add(report)
    await session.flush()
    record_audit(session, request, user.id, "donor.report", "donor_report", report.id)
    await session.commit()
    await session.refresh(report)
    return DonorReportResponse.model_validate(report)


@router.get("/donors/blocks", response_model=list[DonorBlockResponse])
async def list_donor_blocks(
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[DonorBlockResponse]:
    rows: list[DonorBlock] = await paginate(
        session,
        select(DonorBlock)
        .where(DonorBlock.blocker_id == user.id)
        .order_by(DonorBlock.created_at.desc()),
        page,
        limit,
        response,
    )
    return [DonorBlockResponse.model_validate(row) for row in rows]


@router.delete("/donors/{user_id}/block", status_code=204)
async def unblock_donor(
    user_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    block = (
        await session.execute(
            select(DonorBlock).where(
                DonorBlock.blocker_id == user.id, DonorBlock.blocked_id == user_id
            )
        )
    ).scalar_one_or_none()
    if block is None:
        raise ApiError(404, "block_not_found", "You have not blocked this user")
    record_audit(session, request, user.id, "donor.unblock", "donor_block", block.id)
    await session.delete(block)
    await session.commit()
    return Response(status_code=204)

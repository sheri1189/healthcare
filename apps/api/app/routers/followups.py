from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.models.followup import Followup
from app.models.medicine import Prescription
from app.models.user import User
from app.schemas.followup import FollowupAnswerRequest, FollowupResponse
from app.services.audit import record_audit
from app.services.clinician_alerts import maybe_alert_clinician
from app.services.dosing import karachi_today
from app.services.followups import to_responses
from app.services.medicines import now_utc
from app.services.profiles import get_owned_profile

router = APIRouter(prefix="/followups", tags=["followups"])


@router.get("", response_model=list[FollowupResponse])
async def list_followups(
    request: Request,
    profile_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    pending_only: Annotated[bool, Query()] = True,
) -> list[FollowupResponse]:
    await get_owned_profile(session, user.id, profile_id)
    condition = [
        Followup.profile_id == profile_id,
        Prescription.deleted_at.is_(None),
    ]
    if pending_only:
        condition.append(Followup.answered_at.is_(None))
    rows = (
        (
            await session.execute(
                select(Followup)
                .join(Prescription, Prescription.id == Followup.prescription_id)
                .where(*condition)
                .order_by(Followup.due_on, Followup.day_number)
            )
        )
        .scalars()
        .all()
    )
    record_audit(session, request, user.id, "followup.list", "profile", profile_id)
    await session.commit()
    return await to_responses(session, list(rows), karachi_today())


@router.post("/{followup_id}/answer", response_model=FollowupResponse)
async def answer_followup(
    followup_id: UUID,
    body: FollowupAnswerRequest,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> FollowupResponse:
    followup = await session.get(Followup, followup_id)
    if followup is None:
        raise ApiError(404, "followup_not_found", "This check-in does not exist")
    await get_owned_profile(session, user.id, followup.profile_id)
    prescription = await session.get(Prescription, followup.prescription_id)
    if prescription is None or prescription.deleted_at is not None:
        raise ApiError(404, "followup_not_found", "This check-in does not exist")
    today = karachi_today()
    if followup.due_on > today:
        raise ApiError(409, "followup_not_due", "This check-in is not due yet")
    if followup.answered_at is not None:
        raise ApiError(409, "followup_answered", "This check-in was already answered")
    followup.answer = body.answer
    followup.answered_at = now_utc()
    await session.flush()
    await maybe_alert_clinician(session, followup)
    record_audit(session, request, user.id, "followup.answer", "followup", followup.id)
    await session.commit()
    await session.refresh(followup)
    return (await to_responses(session, [followup], today))[0]

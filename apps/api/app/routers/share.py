import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.core.ratelimit import sensitive_limiter
from app.models.consent import Consent
from app.models.medicine import DoseSchedule, Prescription, PrescriptionItem
from app.models.profile import Profile
from app.models.share import ShareLink
from app.models.user import User
from app.schemas.share import (
    SharedMedicine,
    SharedProfileSummary,
    ShareLinkCreate,
    ShareLinkCreated,
)
from app.services.access import aware
from app.services.audit import record_audit
from app.services.dosing import karachi_today
from app.services.profiles import get_owned_profile

router = APIRouter(tags=["share"])


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


async def _require_share_consent(session: AsyncSession, user_id: UUID) -> None:
    found = (
        await session.execute(
            select(Consent.id).where(
                Consent.user_id == user_id,
                Consent.type == "share_record",
                Consent.revoked_at.is_(None),
            )
        )
    ).first()
    if found is None:
        raise ApiError(
            403, "consent_required", "Allow sharing a record in Privacy and consents first"
        )


@router.post("/share-links", response_model=ShareLinkCreated, status_code=201)
async def create_share_link(
    body: ShareLinkCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ShareLinkCreated:
    sensitive_limiter.check(user.id)
    await get_owned_profile(session, user.id, body.profile_id)
    await _require_share_consent(session, user.id)
    token = secrets.token_urlsafe(32)
    link = ShareLink(
        profile_id=body.profile_id,
        owner_user_id=user.id,
        token_hash=_hash_token(token),
        scope=body.scope,
        expires_at=datetime.now(UTC) + timedelta(hours=body.expires_in_hours),
    )
    session.add(link)
    await session.flush()
    record_audit(session, request, user.id, "share_link.create", "profile", body.profile_id)
    await session.commit()
    await session.refresh(link)
    return ShareLinkCreated(
        id=link.id,
        profile_id=link.profile_id,
        scope=link.scope,
        token=token,
        expires_at=aware(link.expires_at),
    )


@router.delete("/share-links/{link_id}", status_code=204)
async def revoke_share_link(
    link_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    link = await session.get(ShareLink, link_id)
    if link is None or link.owner_user_id != user.id:
        raise ApiError(404, "share_link_not_found", "This share link does not exist")
    if link.revoked_at is None:
        link.revoked_at = datetime.now(UTC)
    record_audit(session, request, user.id, "share_link.revoke", "profile", link.profile_id)
    await session.commit()
    return Response(status_code=204)


@router.get("/shared/{token}", response_model=SharedProfileSummary)
async def read_shared_profile(
    token: str,
    request: Request,
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SharedProfileSummary:
    now = datetime.now(UTC)
    link = (
        await session.execute(select(ShareLink).where(ShareLink.token_hash == _hash_token(token)))
    ).scalar_one_or_none()
    if link is None or link.revoked_at is not None or aware(link.expires_at) <= now:
        raise ApiError(404, "share_link_not_found", "This share link does not exist")
    profile = await session.get(Profile, link.profile_id)
    if profile is None or profile.deleted_at is not None:
        raise ApiError(404, "share_link_not_found", "This share link does not exist")
    today = karachi_today()
    items = (
        (
            await session.execute(
                select(PrescriptionItem)
                .join(Prescription, PrescriptionItem.prescription_id == Prescription.id)
                .join(DoseSchedule, DoseSchedule.item_id == PrescriptionItem.id)
                .where(
                    Prescription.profile_id == profile.id,
                    Prescription.deleted_at.is_(None),
                    PrescriptionItem.deleted_at.is_(None),
                    DoseSchedule.active.is_(True),
                    DoseSchedule.start_date <= today,
                    or_(DoseSchedule.end_date.is_(None), DoseSchedule.end_date >= today),
                )
                .order_by(PrescriptionItem.name)
            )
        )
        .scalars()
        .all()
    )
    record_audit(session, request, None, "share_link.read", "profile", profile.id)
    await session.commit()
    return SharedProfileSummary(
        name=profile.name,
        relation=profile.relation,
        blood_group=profile.blood_group,
        allergies=list(profile.allergies),
        conditions=list(profile.conditions),
        medicines=[
            SharedMedicine(
                name=item.name,
                strength=item.strength,
                frequency=item.frequency,
                timing=item.timing,
            )
            for item in items
        ],
        expires_at=aware(link.expires_at),
    )

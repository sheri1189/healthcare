from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.models.access import ProfileAccess
from app.models.consent import Consent
from app.models.extraction import Extraction
from app.models.job import Job
from app.models.profile import Profile
from app.models.user import User
from app.schemas.common import Page
from app.schemas.consent import ConsentCreate, ConsentResponse
from app.services.audit import record_audit
from app.services.profiles import get_owned_profile

router = APIRouter(prefix="/consents", tags=["consents"])

CONSENT_VERSION = "1"


@router.get("", response_model=Page[ConsentResponse])
async def list_consents(
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    active_only: bool = True,
) -> Page[ConsentResponse]:
    condition = [Consent.user_id == user.id]
    if active_only:
        condition.append(Consent.revoked_at.is_(None))
    total = (
        await session.execute(select(func.count()).select_from(Consent).where(*condition))
    ).scalar_one()
    rows = await session.execute(
        select(Consent)
        .where(*condition)
        .order_by(Consent.granted_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    )
    record_audit(session, request, user.id, "consent.list", "user", user.id)
    await session.commit()
    return Page[ConsentResponse](
        items=[ConsentResponse.model_validate(row) for row in rows.scalars()],
        total=total,
        page=page,
        limit=limit,
    )


@router.post("", response_model=ConsentResponse, status_code=201)
async def grant_consent(
    body: ConsentCreate,
    request: Request,
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ConsentResponse:
    if body.profile_id is not None:
        await get_owned_profile(session, user.id, body.profile_id)
    existing = (
        (
            await session.execute(
                select(Consent).where(
                    Consent.user_id == user.id,
                    Consent.type == body.type,
                    Consent.version == CONSENT_VERSION,
                    Consent.revoked_at.is_(None),
                    Consent.profile_id.is_(None)
                    if body.profile_id is None
                    else Consent.profile_id == body.profile_id,
                )
            )
        )
        .scalars()
        .first()
    )
    if existing is not None:
        response.status_code = 200
        return ConsentResponse.model_validate(existing)
    consent = Consent(
        user_id=user.id,
        profile_id=body.profile_id,
        type=body.type,
        version=CONSENT_VERSION,
        granted_at=datetime.now(UTC),
    )
    session.add(consent)
    await session.flush()
    record_audit(session, request, user.id, "consent.grant", "consent", consent.id)
    await session.commit()
    await session.refresh(consent)
    return ConsentResponse.model_validate(consent)


@router.delete("/{consent_id}", status_code=204)
async def revoke_consent(
    consent_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    consent = await session.get(Consent, consent_id)
    if consent is None or consent.user_id != user.id:
        raise ApiError(404, "consent_not_found", "This consent does not exist")
    if consent.revoked_at is None:
        now = datetime.now(UTC)
        consent.revoked_at = now
        if consent.type == "share_record":
            profile_ids = select(Profile.id).where(Profile.owner_user_id == user.id)
            if consent.profile_id is not None:
                profile_ids = profile_ids.where(Profile.id == consent.profile_id)
            grants = (
                (
                    await session.execute(
                        select(ProfileAccess).where(
                            ProfileAccess.profile_id.in_(profile_ids),
                            ProfileAccess.revoked_at.is_(None),
                        )
                    )
                )
                .scalars()
                .all()
            )
            for grant in grants:
                grant.revoked_at = now
                grant.invite_hash = None
        if consent.type == "ai_extraction":
            pending = (
                (
                    await session.execute(
                        select(Extraction).where(
                            Extraction.user_id == user.id, Extraction.status == "pending"
                        )
                    )
                )
                .scalars()
                .all()
            )
            pending_ids = {str(item.id) for item in pending}
            for item in pending:
                item.status = "failed"
                item.error = "consent_required"
            if pending_ids:
                jobs = (
                    (
                        await session.execute(
                            select(Job).where(Job.status.in_(("pending", "running")))
                        )
                    )
                    .scalars()
                    .all()
                )
                for job in jobs:
                    if str(job.payload.get("extraction_id")) in pending_ids:
                        job.status = "failed"
                        job.last_error = "consent_required"
        record_audit(session, request, user.id, "consent.revoke", "consent", consent.id)
        await session.commit()
    return Response(status_code=204)

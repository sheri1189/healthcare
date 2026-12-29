from datetime import UTC, datetime, timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.core.ratelimit import RateLimiter
from app.models.access import CaregiverAlert, ProfileAccess
from app.models.consent import Consent
from app.models.medicine import DoseLog, DoseSchedule, PrescriptionItem
from app.models.profile import Profile
from app.models.user import User
from app.schemas.access import (
    AccessAccept,
    AccessCreate,
    AccessInvite,
    AccessResponse,
    CaregiverAlertResponse,
    SharedProfile,
)
from app.services.access import (
    active_grant_conditions,
    aware,
    hash_code,
    new_code,
)
from app.services.audit import record_audit
from app.services.profiles import get_owned_profile

router = APIRouter(tags=["access"])

INVITE_HOURS = 48
accept_limiter = RateLimiter(limit=10, window_seconds=3600, code="access_rate_limited")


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


@router.post("/profiles/{profile_id}/access", response_model=AccessInvite, status_code=201)
async def create_access(
    profile_id: UUID,
    body: AccessCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AccessInvite:
    await get_owned_profile(session, user.id, profile_id)
    await _require_share_consent(session, user.id)
    now = datetime.now(UTC)
    code = new_code()
    grant = ProfileAccess(
        profile_id=profile_id,
        scope=body.scope,
        invite_hash=hash_code(code),
        invite_expires_at=now + timedelta(hours=INVITE_HOURS),
        expires_at=now + timedelta(days=body.expires_in_days) if body.expires_in_days else None,
    )
    session.add(grant)
    await session.flush()
    record_audit(session, request, user.id, "access.invite", "profile", profile_id)
    await session.commit()
    await session.refresh(grant)
    return AccessInvite(
        id=grant.id,
        code=code,
        scope=grant.scope,
        invite_expires_at=aware(grant.invite_expires_at or now),
        expires_at=grant.expires_at,
    )


@router.get("/profiles/{profile_id}/access", response_model=list[AccessResponse])
async def list_access(
    profile_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[AccessResponse]:
    await get_owned_profile(session, user.id, profile_id)
    now = datetime.now(UTC)
    rows = (
        (
            await session.execute(
                select(ProfileAccess)
                .where(ProfileAccess.profile_id == profile_id, ProfileAccess.revoked_at.is_(None))
                .order_by(ProfileAccess.created_at.desc())
            )
        )
        .scalars()
        .all()
    )
    record_audit(session, request, user.id, "access.list", "profile", profile_id)
    await session.commit()
    return [
        AccessResponse(
            id=row.id,
            accepted=row.grantee_user_id is not None,
            scope=row.scope,
            created_at=row.created_at,
            invite_expires_at=row.invite_expires_at,
            expires_at=row.expires_at,
        )
        for row in rows
        if (
            row.grantee_user_id is not None
            and (row.expires_at is None or aware(row.expires_at) > now)
        )
        or (
            row.grantee_user_id is None
            and row.invite_expires_at is not None
            and aware(row.invite_expires_at) > now
        )
    ]


@router.delete("/profiles/{profile_id}/access/{access_id}", status_code=204)
async def revoke_access(
    profile_id: UUID,
    access_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    await get_owned_profile(session, user.id, profile_id)
    grant = await session.get(ProfileAccess, access_id)
    if grant is None or grant.profile_id != profile_id or grant.revoked_at is not None:
        raise ApiError(404, "access_not_found", "This access does not exist")
    grant.revoked_at = datetime.now(UTC)
    grant.invite_hash = None
    record_audit(session, request, user.id, "access.revoke", "profile", profile_id)
    await session.commit()
    return Response(status_code=204)


@router.post("/access/accept", response_model=SharedProfile)
async def accept_access(
    body: AccessAccept,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SharedProfile:
    accept_limiter.check(user.id)
    now = datetime.now(UTC)
    grant = (
        await session.execute(
            select(ProfileAccess).where(
                ProfileAccess.invite_hash == hash_code(body.code),
                ProfileAccess.revoked_at.is_(None),
                ProfileAccess.grantee_user_id.is_(None),
            )
        )
    ).scalar_one_or_none()
    if grant is None or grant.invite_expires_at is None or aware(grant.invite_expires_at) <= now:
        raise ApiError(404, "invite_invalid", "This code is not valid or has expired")
    profile = await session.get(Profile, grant.profile_id)
    if profile is None or profile.deleted_at is not None:
        raise ApiError(404, "invite_invalid", "This code is not valid or has expired")
    if profile.owner_user_id == user.id:
        raise ApiError(422, "own_profile", "You cannot use a code for your own profile")
    grant.grantee_user_id = user.id
    grant.invite_hash = None
    grant.invite_expires_at = None
    record_audit(session, request, user.id, "access.accept", "profile", profile.id)
    await session.commit()
    return SharedProfile(
        access_id=grant.id,
        profile_id=profile.id,
        name=profile.name,
        relation=profile.relation,
        scope=grant.scope,
        expires_at=grant.expires_at,
    )


@router.get("/access/shared", response_model=list[SharedProfile])
async def list_shared(
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[SharedProfile]:
    now = datetime.now(UTC)
    rows = (
        await session.execute(
            select(ProfileAccess, Profile)
            .join(Profile, Profile.id == ProfileAccess.profile_id)
            .where(
                ProfileAccess.grantee_user_id == user.id,
                Profile.deleted_at.is_(None),
                *active_grant_conditions(now),
            )
            .order_by(Profile.name)
        )
    ).all()
    record_audit(session, request, user.id, "access.shared_list", "user", user.id)
    await session.commit()
    return [
        SharedProfile(
            access_id=grant.id,
            profile_id=profile.id,
            name=profile.name,
            relation=profile.relation,
            scope=grant.scope,
            expires_at=grant.expires_at,
        )
        for grant, profile in rows
    ]


@router.delete("/access/shared/{access_id}", status_code=204)
async def leave_shared(
    access_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    grant = await session.get(ProfileAccess, access_id)
    if grant is None or grant.grantee_user_id != user.id or grant.revoked_at is not None:
        raise ApiError(404, "access_not_found", "This access does not exist")
    grant.revoked_at = datetime.now(UTC)
    record_audit(session, request, user.id, "access.leave", "profile", grant.profile_id)
    await session.commit()
    return Response(status_code=204)


@router.get("/caregiver/alerts", response_model=list[CaregiverAlertResponse])
async def list_alerts(
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[CaregiverAlertResponse]:
    now = datetime.now(UTC)
    rows = (
        await session.execute(
            select(CaregiverAlert, Profile, PrescriptionItem.name)
            .join(Profile, Profile.id == CaregiverAlert.profile_id)
            .join(DoseSchedule, DoseSchedule.id == CaregiverAlert.schedule_id)
            .join(PrescriptionItem, PrescriptionItem.id == DoseSchedule.item_id)
            .join(
                ProfileAccess,
                (ProfileAccess.profile_id == CaregiverAlert.profile_id)
                & (ProfileAccess.grantee_user_id == CaregiverAlert.grantee_user_id),
            )
            .where(
                CaregiverAlert.grantee_user_id == user.id,
                Profile.deleted_at.is_(None),
                *active_grant_conditions(now),
            )
            .order_by(CaregiverAlert.due_at.desc())
            .limit(100)
        )
    ).all()
    handled = {
        (log.schedule_id, aware(log.due_at))
        for log in (
            await session.execute(
                select(DoseLog).where(
                    DoseLog.schedule_id.in_({alert.schedule_id for alert, _, _ in rows})
                )
            )
        )
        .scalars()
        .all()
    }
    seen_keys: set[UUID] = set()
    result: list[CaregiverAlertResponse] = []
    for alert, profile, name in rows:
        if alert.id in seen_keys:
            continue
        seen_keys.add(alert.id)
        result.append(
            CaregiverAlertResponse(
                id=alert.id,
                profile_id=profile.id,
                profile_name=profile.name,
                medicine_name=name,
                due_at=aware(alert.due_at),
                kind="missed" if alert.kind == "missed" else "not_synced",
                resolved=(alert.schedule_id, aware(alert.due_at)) in handled,
                seen=alert.seen_at is not None,
                created_at=alert.created_at,
            )
        )
    record_audit(session, request, user.id, "caregiver.alerts_list", "user", user.id)
    await session.commit()
    return result


@router.post("/caregiver/alerts/seen", status_code=204)
async def mark_seen(
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    await session.execute(
        update(CaregiverAlert)
        .where(CaregiverAlert.grantee_user_id == user.id, CaregiverAlert.seen_at.is_(None))
        .values(seen_at=datetime.now(UTC))
    )
    record_audit(session, request, user.id, "caregiver.alerts_seen", "user", user.id)
    await session.commit()
    return Response(status_code=204)

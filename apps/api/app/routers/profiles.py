from datetime import UTC, date, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import AuthUser, get_auth_user
from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.models.medicine import DoseSchedule, Prescription, PrescriptionItem
from app.models.profile import Profile
from app.models.user import User
from app.models.vital import Vital
from app.schemas.common import Page
from app.schemas.profile import ProfileCreate, ProfileResponse, ProfileUpdate
from app.services.audit import record_audit
from app.services.dosing import karachi_today
from app.services.pdf_export import build_pdf
from app.services.profiles import ensure_self_profile, get_owned_profile

router = APIRouter(prefix="/profiles", tags=["profiles"])

MINIMUM_SELF_AGE = 18


def _age_on(birth_date: date, today: date) -> int:
    return (
        today.year
        - birth_date.year
        - ((today.month, today.day) < (birth_date.month, birth_date.day))
    )


def _require_adult(profile: Profile) -> None:
    if profile.relation != "self" or profile.birth_date is None:
        return
    if _age_on(profile.birth_date, datetime.now(UTC).date()) < MINIMUM_SELF_AGE:
        raise ApiError(422, "underage", "You must be 18 or older to hold an account")


@router.get("", response_model=Page[ProfileResponse])
async def list_profiles(
    request: Request,
    auth_user: Annotated[AuthUser, Depends(get_auth_user)],
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> Page[ProfileResponse]:
    await ensure_self_profile(session, user, auth_user.email)
    condition = (Profile.owner_user_id == user.id, Profile.deleted_at.is_(None))
    total = (
        await session.execute(select(func.count()).select_from(Profile).where(*condition))
    ).scalar_one()
    rows = await session.execute(
        select(Profile)
        .where(*condition)
        .order_by((Profile.relation == "self").desc(), Profile.created_at)
        .offset((page - 1) * limit)
        .limit(limit)
    )
    record_audit(session, request, user.id, "profile.list", "profile", None)
    await session.commit()
    return Page[ProfileResponse](
        items=[ProfileResponse.model_validate(row) for row in rows.scalars()],
        total=total,
        page=page,
        limit=limit,
    )


@router.post("", response_model=ProfileResponse, status_code=201)
async def create_profile(
    body: ProfileCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProfileResponse:
    profile = Profile(
        owner_user_id=user.id,
        name=body.name,
        relation=body.relation,
        birth_date=body.birth_date,
        sex=body.sex,
        blood_group=body.blood_group,
        allergies=body.allergies,
        conditions=body.conditions,
        emergency_contacts=[contact.model_dump() for contact in body.emergency_contacts],
    )
    session.add(profile)
    await session.flush()
    record_audit(session, request, user.id, "profile.create", "profile", profile.id)
    await session.commit()
    await session.refresh(profile)
    return ProfileResponse.model_validate(profile)


@router.get("/{profile_id}", response_model=ProfileResponse)
async def read_profile(
    profile_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProfileResponse:
    profile = await get_owned_profile(session, user.id, profile_id)
    record_audit(session, request, user.id, "profile.read", "profile", profile.id)
    await session.commit()
    return ProfileResponse.model_validate(profile)


@router.get("/{profile_id}/export.pdf")
async def export_profile_pdf(
    profile_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    profile = await get_owned_profile(session, user.id, profile_id)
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
    vitals = (
        (
            await session.execute(
                select(Vital)
                .where(Vital.profile_id == profile.id, Vital.deleted_at.is_(None))
                .order_by(Vital.measured_at.desc())
                .limit(20)
            )
        )
        .scalars()
        .all()
    )
    lines = [
        "Shifora health record",
        f"Name: {profile.name}",
        f"Relation: {profile.relation}",
        f"Blood group: {profile.blood_group or 'not recorded'}",
        f"Allergies: {', '.join(profile.allergies) or 'none recorded'}",
        f"Conditions: {', '.join(profile.conditions) or 'none recorded'}",
        "",
        "Active medicines:",
    ]
    lines += [
        f"- {item.name} {item.strength or ''} {item.frequency} {item.timing or ''}".strip()
        for item in items
    ] or ["- none recorded"]
    lines += ["", "Recent vitals:"]
    lines += [
        f"- {vital.measured_at.date().isoformat()} {vital.type}: "
        f"{vital.value_1:g}"
        f"{f'/{vital.value_2:g}' if vital.value_2 is not None else ''} {vital.unit}"
        for vital in vitals
    ] or ["- none recorded"]
    record_audit(session, request, user.id, "profile.export_pdf", "profile", profile.id)
    await session.commit()
    return Response(
        content=build_pdf(lines),
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="shifora-record.pdf"'},
    )


@router.patch("/{profile_id}", response_model=ProfileResponse)
async def update_profile(
    profile_id: UUID,
    body: ProfileUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProfileResponse:
    profile = await get_owned_profile(session, user.id, profile_id)
    changes = body.model_dump(exclude_unset=True)
    for key in ("name", "relation", "allergies", "conditions", "emergency_contacts"):
        if key in changes and changes[key] is None:
            del changes[key]
    if profile.relation == "self" and "relation" in changes:
        raise ApiError(422, "relation_locked", "The relation of your own profile cannot change")
    for key, value in changes.items():
        setattr(profile, key, value)
    _require_adult(profile)
    record_audit(session, request, user.id, "profile.update", "profile", profile.id)
    await session.commit()
    await session.refresh(profile)
    return ProfileResponse.model_validate(profile)


@router.delete("/{profile_id}", status_code=204)
async def delete_profile(
    profile_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    profile = await get_owned_profile(session, user.id, profile_id)
    if profile.relation == "self":
        raise ApiError(409, "cannot_delete_self", "Your own profile cannot be removed")
    profile.deleted_at = datetime.now(UTC)
    record_audit(session, request, user.id, "profile.delete", "profile", profile.id)
    await session.commit()
    return Response(status_code=204)

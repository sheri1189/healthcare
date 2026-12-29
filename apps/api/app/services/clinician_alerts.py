from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.clinic import ClinicianAlert, Professional, Visit
from app.models.consent import Consent
from app.models.followup import Followup
from app.models.medicine import Prescription
from app.models.profile import Profile
from app.services.push import send_push


async def maybe_alert_clinician(session: AsyncSession, followup: Followup) -> ClinicianAlert | None:
    if followup.answer != "worse":
        return None
    profile = await session.get(Profile, followup.profile_id)
    if profile is None:
        return None
    consent = (
        await session.execute(
            select(Consent.id).where(
                Consent.user_id == profile.owner_user_id,
                Consent.type == "clinician_alerts",
                Consent.revoked_at.is_(None),
            )
        )
    ).first()
    if consent is None:
        return None
    professional: Professional | None = None
    clinic_id = None
    prescription = await session.get(Prescription, followup.prescription_id)
    if prescription is not None and prescription.visit_id is not None:
        visit = await session.get(Visit, prescription.visit_id)
        if visit is not None:
            professional = await session.get(Professional, visit.professional_id)
            clinic_id = visit.clinic_id
    if professional is None:
        visit = (
            (
                await session.execute(
                    select(Visit)
                    .where(Visit.profile_id == followup.profile_id)
                    .order_by(Visit.date.desc(), Visit.created_at.desc())
                )
            )
            .scalars()
            .first()
        )
        if visit is not None:
            professional = await session.get(Professional, visit.professional_id)
            clinic_id = visit.clinic_id
    if professional is None or professional.status != "verified":
        return None
    existing = (
        await session.execute(
            select(ClinicianAlert).where(ClinicianAlert.followup_id == followup.id)
        )
    ).scalar_one_or_none()
    if existing is not None:
        return existing
    alert = ClinicianAlert(
        professional_id=professional.id,
        profile_id=followup.profile_id,
        followup_id=followup.id,
        clinic_id=clinic_id,
    )
    session.add(alert)
    await session.flush()
    await send_push(session, professional.user_id, "You have an update", "clinician_alert")
    return alert

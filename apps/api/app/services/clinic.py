from datetime import UTC, date, datetime, time, timedelta
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError
from app.models.clinic import (
    Appointment,
    Clinic,
    ClinicStaff,
    PriceItem,
    Professional,
    QueueToken,
    TreatmentPlan,
    Visit,
)
from app.models.profile import Profile
from app.schemas.clinic import (
    ClinicResponse,
    PriceItemResponse,
    ProfessionalResponse,
    StaffResponse,
)
from app.services.access import aware
from app.services.dosing import KARACHI, karachi_today


async def get_professional(session: AsyncSession, user_id: UUID) -> Professional | None:
    return (
        await session.execute(select(Professional).where(Professional.user_id == user_id))
    ).scalar_one_or_none()


async def require_verified_professional(
    session: AsyncSession, user_id: UUID, type_: str | None = None
) -> Professional:
    professional = await get_professional(session, user_id)
    if professional is None or professional.status != "verified":
        raise ApiError(
            403, "professional_not_verified", "Your professional registration is not verified yet"
        )
    if type_ is not None and professional.type != type_:
        raise ApiError(
            403, "professional_type_mismatch", "This action needs a different professional type"
        )
    return professional


async def get_clinic(session: AsyncSession, clinic_id: UUID) -> Clinic:
    clinic = await session.get(Clinic, clinic_id)
    if clinic is None or clinic.deleted_at is not None:
        raise ApiError(404, "clinic_not_found", "This clinic does not exist")
    return clinic


async def staff_role(session: AsyncSession, clinic_id: UUID, user_id: UUID) -> str | None:
    clinic = await session.get(Clinic, clinic_id)
    if clinic is not None and clinic.owner_id == user_id and clinic.deleted_at is None:
        return "owner"
    row = (
        await session.execute(
            select(ClinicStaff.role).where(
                ClinicStaff.clinic_id == clinic_id, ClinicStaff.user_id == user_id
            )
        )
    ).scalar_one_or_none()
    return row


async def require_staff(session: AsyncSession, clinic_id: UUID, user_id: UUID) -> str:
    await get_clinic(session, clinic_id)
    role = await staff_role(session, clinic_id, user_id)
    if role is None:
        raise ApiError(403, "clinic_staff_required", "You are not staff at this clinic")
    return role


async def clinic_response(session: AsyncSession, clinic: Clinic) -> ClinicResponse:
    prices = (
        (
            await session.execute(
                select(PriceItem)
                .where(PriceItem.clinic_id == clinic.id)
                .order_by(PriceItem.category, PriceItem.name)
            )
        )
        .scalars()
        .all()
    )
    staff_rows = (
        (await session.execute(select(ClinicStaff).where(ClinicStaff.clinic_id == clinic.id)))
        .scalars()
        .all()
    )
    professionals: list[Professional] = []
    staff: list[StaffResponse] = []
    for row in staff_rows:
        professional = await get_professional(session, row.user_id)
        if professional is not None and professional.status == "verified":
            professionals.append(professional)
        staff.append(
            StaffResponse(
                id=row.id,
                clinic_id=row.clinic_id,
                user_id=row.user_id,
                role=row.role,
                professional_id=professional.id if professional else None,
                professional_type=professional.type if professional else None,
                professional_status=professional.status if professional else None,
            )
        )
    return ClinicResponse(
        id=clinic.id,
        owner_id=clinic.owner_id,
        name=clinic.name,
        type=clinic.type,
        city=clinic.city,
        address=clinic.address,
        lat=clinic.lat,
        lng=clinic.lng,
        timings=dict(clinic.timings or {}),
        phone=clinic.phone,
        is_teaching=clinic.is_teaching,
        prices=[PriceItemResponse.model_validate(price) for price in prices],
        staff=staff,
        professionals=[ProfessionalResponse.model_validate(p) for p in professionals],
    )


def day_bounds(day: date) -> tuple[datetime, datetime]:
    start = datetime.combine(day, time.min, tzinfo=KARACHI).astimezone(UTC)
    return start, start + timedelta(days=1)


async def has_active_visit(
    session: AsyncSession, professional: Professional, profile_id: UUID, today: date | None = None
) -> bool:
    day = today or karachi_today()
    start, end = day_bounds(day)
    appointment = (
        await session.execute(
            select(Appointment.id).where(
                Appointment.profile_id == profile_id,
                Appointment.professional_id == professional.id,
                Appointment.starts_at >= start,
                Appointment.starts_at < end,
                Appointment.status.in_(("booked", "confirmed")),
            )
        )
    ).first()
    if appointment is not None:
        return True
    token = (
        await session.execute(
            select(QueueToken.id)
            .outerjoin(ClinicStaff, ClinicStaff.clinic_id == QueueToken.clinic_id)
            .where(
                QueueToken.profile_id == profile_id,
                QueueToken.date == day,
                QueueToken.status.in_(("waiting", "called")),
                or_(
                    QueueToken.professional_id == professional.id,
                    QueueToken.professional_id.is_(None),
                ),
                or_(
                    QueueToken.professional_id == professional.id,
                    ClinicStaff.user_id == professional.user_id,
                ),
            )
        )
    ).first()
    return token is not None


async def is_treating(session: AsyncSession, professional: Professional, profile_id: UUID) -> bool:
    if await has_active_visit(session, professional, profile_id):
        return True
    visit = (
        await session.execute(
            select(Visit.id).where(
                Visit.profile_id == profile_id, Visit.professional_id == professional.id
            )
        )
    ).first()
    if visit is not None:
        return True
    plan = (
        await session.execute(
            select(TreatmentPlan.id).where(
                TreatmentPlan.profile_id == profile_id,
                TreatmentPlan.professional_id == professional.id,
            )
        )
    ).first()
    return plan is not None


async def profile_owner_id(session: AsyncSession, profile_id: UUID) -> UUID | None:
    profile = await session.get(Profile, profile_id)
    return profile.owner_user_id if profile is not None and profile.deleted_at is None else None


async def queue_position(session: AsyncSession, token: QueueToken) -> int:
    if token.status not in ("waiting", "called"):
        return 0
    count = (
        await session.execute(
            select(func.count(QueueToken.id)).where(
                QueueToken.clinic_id == token.clinic_id,
                QueueToken.date == token.date,
                QueueToken.status.in_(("waiting", "called")),
                QueueToken.number < token.number,
            )
        )
    ).scalar_one()
    return int(count) + 1


async def estimated_wait(session: AsyncSession, clinic_id: UUID, position: int) -> float | None:
    rows = (
        (
            await session.execute(
                select(QueueToken)
                .where(
                    QueueToken.clinic_id == clinic_id,
                    QueueToken.status == "done",
                    QueueToken.called_at.is_not(None),
                    QueueToken.done_at.is_not(None),
                )
                .order_by(QueueToken.done_at.desc())
                .limit(10)
            )
        )
        .scalars()
        .all()
    )
    if not rows:
        return None
    durations = [
        (aware(row.done_at) - aware(row.called_at)).total_seconds() / 60
        for row in rows
        if row.done_at is not None and row.called_at is not None
    ]
    if not durations:
        return None
    return round(sum(durations) / len(durations) * max(position - 1, 0), 1)

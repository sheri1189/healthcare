from datetime import UTC, date, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.core.ratelimit import sensitive_limiter
from app.models.clinic import Clinic, ClinicStaff, PriceItem, Professional
from app.models.user import User
from app.schemas.clinic import (
    ClinicCreate,
    ClinicResponse,
    ClinicUpdate,
    PriceItemCreate,
    PriceItemResponse,
    PriceItemUpdate,
    ProfessionalCreate,
    ProfessionalResponse,
    StaffCreate,
    StaffResponse,
)
from app.services.audit import record_audit
from app.services.clinic import (
    clinic_response,
    get_clinic,
    get_professional,
    require_staff,
    require_verified_professional,
    staff_role,
)
from app.services.dosing import karachi_today

router = APIRouter(tags=["clinics"])


def require_admin(user: User) -> None:
    if user.role != "admin":
        raise ApiError(403, "admin_required", "Only an admin can do this")


@router.post("/professionals", response_model=ProfessionalResponse, status_code=201)
async def create_professional(
    body: ProfessionalCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProfessionalResponse:
    sensitive_limiter.check(user.id)
    existing = await get_professional(session, user.id)
    if existing is not None:
        raise ApiError(409, "professional_exists", "You already registered as a professional")
    professional = Professional(
        user_id=user.id, type=body.type, registration_no=body.registration_no, council=body.council
    )
    session.add(professional)
    await session.flush()
    record_audit(session, request, user.id, "professional.create", "professional", professional.id)
    await session.commit()
    await session.refresh(professional)
    return ProfessionalResponse.model_validate(professional)


@router.get("/professionals/me", response_model=ProfessionalResponse)
async def my_professional(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProfessionalResponse:
    professional = await get_professional(session, user.id)
    if professional is None:
        raise ApiError(404, "professional_not_found", "You are not registered as a professional")
    return ProfessionalResponse.model_validate(professional)


@router.get("/admin/professionals", response_model=list[ProfessionalResponse])
async def admin_list_professionals(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    status: Annotated[str | None, Query()] = None,
) -> list[ProfessionalResponse]:
    require_admin(user)
    query = select(Professional).order_by(Professional.created_at)
    if status is not None:
        if status not in ("pending", "verified", "rejected"):
            raise ApiError(422, "invalid_status", "Choose pending, verified or rejected")
        query = query.where(Professional.status == status)
    rows = (await session.execute(query)).scalars().all()
    return [ProfessionalResponse.model_validate(row) for row in rows]


async def _admin_decide(
    professional_id: UUID, request: Request, user: User, session: AsyncSession, approve: bool
) -> ProfessionalResponse:
    require_admin(user)
    professional = await session.get(Professional, professional_id)
    if professional is None:
        raise ApiError(404, "professional_not_found", "This professional does not exist")
    professional.status = "verified" if approve else "rejected"
    professional.verified_by = user.id if approve else None
    professional.verified_at = datetime.now(UTC) if approve else None
    target = await session.get(User, professional.user_id)
    if target is not None and approve:
        target.role = professional.type
    record_audit(
        session,
        request,
        user.id,
        "professional.approve" if approve else "professional.reject",
        "professional",
        professional.id,
    )
    await session.commit()
    await session.refresh(professional)
    return ProfessionalResponse.model_validate(professional)


@router.post("/admin/professionals/{professional_id}/approve", response_model=ProfessionalResponse)
async def admin_approve(
    professional_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProfessionalResponse:
    return await _admin_decide(professional_id, request, user, session, True)


@router.post("/admin/professionals/{professional_id}/reject", response_model=ProfessionalResponse)
async def admin_reject(
    professional_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ProfessionalResponse:
    return await _admin_decide(professional_id, request, user, session, False)


@router.post("/clinics", response_model=ClinicResponse, status_code=201)
async def create_clinic(
    body: ClinicCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ClinicResponse:
    await require_verified_professional(session, user.id)
    clinic = Clinic(owner_id=user.id, **body.model_dump())
    session.add(clinic)
    await session.flush()
    session.add(ClinicStaff(clinic_id=clinic.id, user_id=user.id, role="owner"))
    record_audit(session, request, user.id, "clinic.create", "clinic", clinic.id)
    await session.commit()
    return await clinic_response(session, clinic)


@router.get("/clinics", response_model=list[ClinicResponse])
async def list_clinics(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    q: Annotated[str | None, Query()] = None,
    city: Annotated[str | None, Query()] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[ClinicResponse]:
    query = select(Clinic).where(Clinic.deleted_at.is_(None))
    if city:
        query = query.where(func.lower(Clinic.city) == city.strip().lower())
    if q:
        needle = f"%{q.strip().lower()}%"
        query = query.where(
            or_(
                func.lower(Clinic.name).like(needle),
                func.lower(Clinic.city).like(needle),
                func.lower(Clinic.address).like(needle),
            )
        )
    rows = (
        (await session.execute(query.order_by(Clinic.name).offset((page - 1) * limit).limit(limit)))
        .scalars()
        .all()
    )
    return [await clinic_response(session, row) for row in rows]


@router.get("/clinics/{clinic_id}", response_model=ClinicResponse)
async def get_one_clinic(
    clinic_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ClinicResponse:
    return await clinic_response(session, await get_clinic(session, clinic_id))


@router.patch("/clinics/{clinic_id}", response_model=ClinicResponse)
async def update_clinic(
    clinic_id: UUID,
    body: ClinicUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ClinicResponse:
    await require_staff(session, clinic_id, user.id)
    clinic = await get_clinic(session, clinic_id)
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(clinic, field, value)
    record_audit(session, request, user.id, "clinic.update", "clinic", clinic.id)
    await session.commit()
    return await clinic_response(session, clinic)


@router.post("/clinics/{clinic_id}/prices", response_model=PriceItemResponse, status_code=201)
async def create_price(
    clinic_id: UUID,
    body: PriceItemCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PriceItemResponse:
    await require_staff(session, clinic_id, user.id)
    price = PriceItem(clinic_id=clinic_id, updated_on=karachi_today(), **body.model_dump())
    session.add(price)
    await session.flush()
    record_audit(session, request, user.id, "clinic.price_create", "clinic", clinic_id)
    await session.commit()
    await session.refresh(price)
    return PriceItemResponse.model_validate(price)


@router.get("/clinics/{clinic_id}/prices", response_model=list[PriceItemResponse])
async def list_prices(
    clinic_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[PriceItemResponse]:
    await get_clinic(session, clinic_id)
    rows = (
        (
            await session.execute(
                select(PriceItem)
                .where(PriceItem.clinic_id == clinic_id)
                .order_by(PriceItem.category, PriceItem.name)
            )
        )
        .scalars()
        .all()
    )
    return [PriceItemResponse.model_validate(row) for row in rows]


async def _get_price(session: AsyncSession, clinic_id: UUID, price_id: UUID) -> PriceItem:
    price = await session.get(PriceItem, price_id)
    if price is None or price.clinic_id != clinic_id:
        raise ApiError(404, "price_not_found", "This price item does not exist")
    return price


@router.patch("/clinics/{clinic_id}/prices/{price_id}", response_model=PriceItemResponse)
async def update_price(
    clinic_id: UUID,
    price_id: UUID,
    body: PriceItemUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PriceItemResponse:
    await require_staff(session, clinic_id, user.id)
    price = await _get_price(session, clinic_id, price_id)
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(price, field, value)
    if price.max_price < price.min_price:
        raise ApiError(422, "invalid_price_range", "Maximum price must be at least the minimum")
    price.updated_on = date.today()
    record_audit(session, request, user.id, "clinic.price_update", "clinic", clinic_id)
    await session.commit()
    await session.refresh(price)
    return PriceItemResponse.model_validate(price)


@router.delete("/clinics/{clinic_id}/prices/{price_id}", status_code=204)
async def delete_price(
    clinic_id: UUID,
    price_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    await require_staff(session, clinic_id, user.id)
    price = await _get_price(session, clinic_id, price_id)
    await session.delete(price)
    record_audit(session, request, user.id, "clinic.price_delete", "clinic", clinic_id)
    await session.commit()
    return Response(status_code=204)


@router.post("/clinics/{clinic_id}/staff", response_model=StaffResponse, status_code=201)
async def add_staff(
    clinic_id: UUID,
    body: StaffCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> StaffResponse:
    clinic = await get_clinic(session, clinic_id)
    if clinic.owner_id != user.id:
        raise ApiError(403, "clinic_owner_required", "Only the clinic owner can add staff")
    target = await session.get(User, body.user_id)
    if target is None or target.deleted_at is not None:
        raise ApiError(404, "user_not_found", "This user does not exist")
    if await staff_role(session, clinic_id, body.user_id) is not None:
        raise ApiError(409, "staff_exists", "This user is already staff at this clinic")
    row = ClinicStaff(clinic_id=clinic_id, user_id=body.user_id, role=body.role)
    session.add(row)
    await session.flush()
    record_audit(session, request, user.id, "clinic.staff_add", "clinic", clinic_id)
    await session.commit()
    await session.refresh(row)
    professional = await get_professional(session, body.user_id)
    return StaffResponse(
        id=row.id,
        clinic_id=row.clinic_id,
        user_id=row.user_id,
        role=row.role,
        professional_id=professional.id if professional else None,
        professional_type=professional.type if professional else None,
        professional_status=professional.status if professional else None,
    )


@router.get("/clinics/{clinic_id}/staff", response_model=list[StaffResponse])
async def list_staff(
    clinic_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[StaffResponse]:
    clinic = await get_clinic(session, clinic_id)
    response = await clinic_response(session, clinic)
    return response.staff

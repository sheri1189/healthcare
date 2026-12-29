from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.pagination import LimitParam, PageParam, paginate
from app.core.permissions import get_current_user
from app.models.clinic import Clinic, Professional
from app.models.medicine import Prescription
from app.models.network import AidProgram, AlertReport, Donor, DonorReport, DrugAlert
from app.models.reference import MedicineRef
from app.models.user import User
from app.schemas.network import (
    AdminMedicineCreate,
    AdminMedicineResponse,
    AdminMedicineUpdate,
    AdminOverview,
    DonorReportResponse,
    DonorReportUpdate,
)
from app.services.audit import record_audit
from app.services.duplicates import brand_key

router = APIRouter(tags=["admin"])


async def _count(session: AsyncSession, query: Select[int]) -> int:
    return (await session.execute(query)).scalar_one()


def _require_admin(user: User) -> None:
    if user.role != "admin":
        raise ApiError(403, "admin_required", "Only an admin can do this")


@router.get("/admin/overview", response_model=AdminOverview)
async def admin_overview(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminOverview:
    _require_admin(user)
    return AdminOverview(
        users=await _count(
            session, select(func.count()).select_from(User).where(User.deleted_at.is_(None))
        ),
        professionals_pending=await _count(
            session,
            select(func.count()).select_from(Professional).where(Professional.status == "pending"),
        ),
        clinics=await _count(
            session, select(func.count()).select_from(Clinic).where(Clinic.deleted_at.is_(None))
        ),
        prescriptions_unverified_review_requested=await _count(
            session,
            select(func.count())
            .select_from(Prescription)
            .where(
                Prescription.verification_status == "unverified",
                Prescription.review_requested_at.is_not(None),
                Prescription.deleted_at.is_(None),
            ),
        ),
        drug_alerts=await _count(session, select(func.count()).select_from(DrugAlert)),
        alert_reports_open=await _count(
            session,
            select(func.count()).select_from(AlertReport).where(AlertReport.status == "open"),
        ),
        donors_available=await _count(
            session, select(func.count()).select_from(Donor).where(Donor.available.is_(True))
        ),
        aid_programs=await _count(
            session,
            select(func.count()).select_from(AidProgram).where(AidProgram.deleted_at.is_(None)),
        ),
    )


@router.get("/admin/donor-reports", response_model=list[DonorReportResponse])
async def admin_list_donor_reports(
    request: Request,
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    status: Annotated[Literal["open", "reviewing", "resolved", "dismissed"] | None, Query()] = None,
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[DonorReportResponse]:
    _require_admin(user)
    query = select(DonorReport).order_by(DonorReport.created_at.desc())
    if status is not None:
        query = query.where(DonorReport.status == status)
    rows: list[DonorReport] = await paginate(session, query, page, limit, response)
    record_audit(session, request, user.id, "donor.report_list", "donor_report", None)
    await session.commit()
    return [DonorReportResponse.model_validate(row) for row in rows]


@router.patch("/admin/donor-reports/{report_id}", response_model=DonorReportResponse)
async def admin_update_donor_report(
    report_id: UUID,
    body: DonorReportUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> DonorReportResponse:
    _require_admin(user)
    report = await session.get(DonorReport, report_id)
    if report is None:
        raise ApiError(404, "donor_report_not_found", "This report does not exist")
    report.status = body.status
    record_audit(session, request, user.id, "donor.report_update", "donor_report", report.id)
    await session.commit()
    await session.refresh(report)
    return DonorReportResponse.model_validate(report)


async def _medicine_by_key(
    session: AsyncSession, key: str, exclude_id: UUID | None = None
) -> MedicineRef | None:
    query = select(MedicineRef).where(MedicineRef.brand_key == key)
    if exclude_id is not None:
        query = query.where(MedicineRef.id != exclude_id)
    return (await session.execute(query)).scalar_one_or_none()


@router.get("/admin/medicines", response_model=list[AdminMedicineResponse])
async def admin_list_medicines(
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    q: Annotated[str | None, Query(max_length=120)] = None,
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[AdminMedicineResponse]:
    _require_admin(user)
    query = select(MedicineRef)
    if q:
        needle = q.strip().lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        query = query.where(func.lower(MedicineRef.brand_name).like(f"%{needle}%", escape="\\"))
    rows: list[MedicineRef] = await paginate(
        session, query.order_by(MedicineRef.brand_name), page, limit, response
    )
    return [AdminMedicineResponse.model_validate(row) for row in rows]


@router.post("/admin/medicines", response_model=AdminMedicineResponse, status_code=201)
async def admin_create_medicine(
    body: AdminMedicineCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminMedicineResponse:
    _require_admin(user)
    key = brand_key(body.brand_name)
    if not key:
        raise ApiError(422, "invalid_brand_name", "Brand name has no usable characters")
    if await _medicine_by_key(session, key) is not None:
        raise ApiError(409, "medicine_exists", "This medicine already exists")
    medicine = MedicineRef(
        brand_name=body.brand_name.strip(),
        brand_key=key,
        salt=body.salt.strip(),
        strength=body.strength,
        form=body.form,
        source="curated",
        source_name=body.source,
        verified_on=body.verified_on,
    )
    session.add(medicine)
    await session.flush()
    record_audit(session, request, user.id, "medicine.create", "medicine", medicine.id)
    await session.commit()
    await session.refresh(medicine)
    return AdminMedicineResponse.model_validate(medicine)


@router.patch("/admin/medicines/{medicine_id}", response_model=AdminMedicineResponse)
async def admin_update_medicine(
    medicine_id: UUID,
    body: AdminMedicineUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AdminMedicineResponse:
    _require_admin(user)
    medicine = await session.get(MedicineRef, medicine_id)
    if medicine is None:
        raise ApiError(404, "medicine_not_found", "This medicine does not exist")
    provided = body.model_dump(exclude_unset=True)
    if "brand_name" in provided and provided["brand_name"] is not None:
        key = brand_key(str(provided["brand_name"]))
        if not key:
            raise ApiError(422, "invalid_brand_name", "Brand name has no usable characters")
        if await _medicine_by_key(session, key, exclude_id=medicine.id) is not None:
            raise ApiError(409, "medicine_exists", "This medicine already exists")
        medicine.brand_key = key
    for field, value in provided.items():
        if value is None:
            continue
        if field == "source":
            medicine.source = "curated"
            medicine.source_name = value
        elif field in ("brand_name", "salt"):
            setattr(medicine, field, str(value).strip())
        else:
            setattr(medicine, field, value)
    record_audit(session, request, user.id, "medicine.update", "medicine", medicine.id)
    await session.commit()
    await session.refresh(medicine)
    return AdminMedicineResponse.model_validate(medicine)


@router.delete("/admin/medicines/{medicine_id}", status_code=204)
async def admin_delete_medicine(
    medicine_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    _require_admin(user)
    medicine = await session.get(MedicineRef, medicine_id)
    if medicine is None:
        raise ApiError(404, "medicine_not_found", "This medicine does not exist")
    record_audit(session, request, user.id, "medicine.delete", "medicine", medicine.id)
    await session.delete(medicine)
    await session.commit()
    return Response(status_code=204)

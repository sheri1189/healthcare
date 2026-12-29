from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.models.clinic import (
    ClinicianAlert,
    PlanSitting,
    ToothRecord,
    TreatmentPlan,
    Visit,
)
from app.models.document import Document
from app.models.profile import Profile
from app.models.user import User
from app.schemas.clinic import (
    ClinicianAlertResponse,
    DentalChartResponse,
    DentalChartUpdate,
    PlanCreate,
    PlanResponse,
    PlanUpdate,
    RecallResponse,
    SittingResponse,
    SittingUpdate,
    ToothRecordResponse,
    VisitCreate,
    VisitResponse,
)
from app.services.access import aware
from app.services.audit import record_audit
from app.services.clinic import (
    get_professional,
    has_active_visit,
    is_treating,
    profile_owner_id,
    require_verified_professional,
)
from app.services.dosing import karachi_today

router = APIRouter(tags=["dental"])


async def _validate_radiograph(
    session: AsyncSession, profile_id: UUID, document_id: UUID | None
) -> None:
    if document_id is None:
        return
    document = await session.get(Document, document_id)
    if (
        document is None
        or document.profile_id != profile_id
        or document.type != "radiograph"
        or document.deleted_at is not None
    ):
        raise ApiError(
            422,
            "document_invalid",
            "The linked document must be a radiograph belonging to this profile",
        )


async def _can_read_profile(session: AsyncSession, user: User, profile_id: UUID) -> bool:
    owner_id = await profile_owner_id(session, profile_id)
    if owner_id is None:
        return False
    if owner_id == user.id:
        return True
    professional = await get_professional(session, user.id)
    if professional is None or professional.status != "verified":
        return False
    return await is_treating(session, professional, profile_id)


@router.post("/visits", response_model=VisitResponse, status_code=201)
async def create_visit(
    body: VisitCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> VisitResponse:
    professional = await require_verified_professional(session, user.id)
    if professional.id != body.professional_id:
        raise ApiError(403, "professional_mismatch", "You can only record your own visits")
    if await profile_owner_id(session, body.profile_id) is None:
        raise ApiError(404, "profile_not_found", "This profile does not exist")
    if not await has_active_visit(session, professional, body.profile_id):
        raise ApiError(
            403,
            "active_visit_required",
            "A visit needs an active appointment or queue token today",
        )
    visit = Visit(**body.model_dump())
    session.add(visit)
    await session.flush()
    record_audit(session, request, user.id, "visit.create", "profile", body.profile_id)
    await session.commit()
    await session.refresh(visit)
    return VisitResponse.model_validate(visit)


@router.get("/visits", response_model=list[VisitResponse])
async def list_visits(
    request: Request,
    profile_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[VisitResponse]:
    if not await _can_read_profile(session, user, profile_id):
        raise ApiError(404, "profile_not_found", "This profile does not exist")
    rows = (
        (
            await session.execute(
                select(Visit).where(Visit.profile_id == profile_id).order_by(Visit.date.desc())
            )
        )
        .scalars()
        .all()
    )
    record_audit(session, request, user.id, "visit.list", "profile", profile_id)
    await session.commit()
    return [VisitResponse.model_validate(row) for row in rows]


@router.get("/dental/{profile_id}/chart", response_model=DentalChartResponse)
async def get_chart(
    profile_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> DentalChartResponse:
    if not await _can_read_profile(session, user, profile_id):
        raise ApiError(404, "profile_not_found", "This profile does not exist")
    rows = (
        (
            await session.execute(
                select(ToothRecord)
                .where(ToothRecord.profile_id == profile_id)
                .order_by(ToothRecord.tooth_fdi, ToothRecord.surface)
            )
        )
        .scalars()
        .all()
    )
    record_audit(session, request, user.id, "dental.chart_read", "profile", profile_id)
    await session.commit()
    return DentalChartResponse(
        profile_id=profile_id,
        records=[ToothRecordResponse.model_validate(row) for row in rows],
    )


@router.put("/dental/{profile_id}/chart", response_model=DentalChartResponse)
async def put_chart(
    profile_id: UUID,
    body: DentalChartUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> DentalChartResponse:
    professional = await require_verified_professional(session, user.id, "dentist")
    if await profile_owner_id(session, profile_id) is None:
        raise ApiError(404, "profile_not_found", "This profile does not exist")
    if not await has_active_visit(session, professional, profile_id):
        raise ApiError(
            403,
            "active_visit_required",
            "Updating the chart needs an active appointment or queue token today",
        )
    for record in body.records:
        await _validate_radiograph(session, profile_id, record.document_id)
    await session.execute(delete(ToothRecord).where(ToothRecord.profile_id == profile_id))
    today = karachi_today()
    for record in body.records:
        session.add(
            ToothRecord(
                profile_id=profile_id,
                professional_id=professional.id,
                recorded_on=today,
                **record.model_dump(),
            )
        )
    record_audit(session, request, user.id, "dental.chart_update", "profile", profile_id)
    await session.commit()
    return await get_chart(profile_id, request, user, session)


async def _plan_response(session: AsyncSession, plan: TreatmentPlan) -> PlanResponse:
    sittings = (
        (
            await session.execute(
                select(PlanSitting)
                .where(PlanSitting.plan_id == plan.id)
                .order_by(PlanSitting.sequence)
            )
        )
        .scalars()
        .all()
    )
    return PlanResponse(
        id=plan.id,
        profile_id=plan.profile_id,
        professional_id=plan.professional_id,
        title=plan.title,
        estimate=plan.estimate,
        status=plan.status,
        document_id=plan.document_id,
        sittings=[SittingResponse.model_validate(row) for row in sittings],
        created_at=aware(plan.created_at),
    )


@router.post("/dental/plans", response_model=PlanResponse, status_code=201)
async def create_plan(
    body: PlanCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PlanResponse:
    professional = await require_verified_professional(session, user.id, "dentist")
    if await profile_owner_id(session, body.profile_id) is None:
        raise ApiError(404, "profile_not_found", "This profile does not exist")
    if not await has_active_visit(session, professional, body.profile_id):
        raise ApiError(
            403,
            "active_visit_required",
            "A treatment plan needs an active appointment or queue token today",
        )
    await _validate_radiograph(session, body.profile_id, body.document_id)
    plan = TreatmentPlan(
        profile_id=body.profile_id,
        professional_id=professional.id,
        title=body.title,
        estimate=body.estimate,
        status=body.status,
        document_id=body.document_id,
    )
    session.add(plan)
    await session.flush()
    for sitting in body.sittings:
        session.add(PlanSitting(plan_id=plan.id, **sitting.model_dump()))
    record_audit(session, request, user.id, "dental.plan_create", "profile", body.profile_id)
    await session.commit()
    await session.refresh(plan)
    return await _plan_response(session, plan)


@router.get("/dental/plans", response_model=list[PlanResponse])
async def list_plans(
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    profile_id: Annotated[UUID | None, Query()] = None,
) -> list[PlanResponse]:
    query = select(TreatmentPlan)
    if profile_id is not None:
        if not await _can_read_profile(session, user, profile_id):
            raise ApiError(404, "profile_not_found", "This profile does not exist")
        query = query.where(TreatmentPlan.profile_id == profile_id)
        record_audit(session, request, user.id, "dental.plan_list", "profile", profile_id)
    else:
        professional = await get_professional(session, user.id)
        if professional is not None and professional.status == "verified":
            query = query.where(TreatmentPlan.professional_id == professional.id)
        else:
            query = query.join(Profile, Profile.id == TreatmentPlan.profile_id).where(
                Profile.owner_user_id == user.id, Profile.deleted_at.is_(None)
            )
    rows = (await session.execute(query.order_by(TreatmentPlan.created_at.desc()))).scalars().all()
    await session.commit()
    return [await _plan_response(session, row) for row in rows]


async def _get_plan(session: AsyncSession, plan_id: UUID) -> TreatmentPlan:
    plan = await session.get(TreatmentPlan, plan_id)
    if plan is None:
        raise ApiError(404, "plan_not_found", "This treatment plan does not exist")
    return plan


@router.get("/dental/plans/{plan_id}", response_model=PlanResponse)
async def get_plan(
    plan_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PlanResponse:
    plan = await _get_plan(session, plan_id)
    if not await _can_read_profile(session, user, plan.profile_id):
        raise ApiError(404, "plan_not_found", "This treatment plan does not exist")
    record_audit(session, request, user.id, "dental.plan_read", "profile", plan.profile_id)
    await session.commit()
    return await _plan_response(session, plan)


@router.patch("/dental/plans/{plan_id}", response_model=PlanResponse)
async def update_plan(
    plan_id: UUID,
    body: PlanUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PlanResponse:
    professional = await require_verified_professional(session, user.id, "dentist")
    plan = await _get_plan(session, plan_id)
    if plan.professional_id != professional.id:
        raise ApiError(404, "plan_not_found", "This treatment plan does not exist")
    values = body.model_dump(exclude_unset=True)
    if "document_id" in values:
        await _validate_radiograph(session, plan.profile_id, values["document_id"])
    for field, value in values.items():
        setattr(plan, field, value)
    record_audit(session, request, user.id, "dental.plan_update", "profile", plan.profile_id)
    await session.commit()
    await session.refresh(plan)
    return await _plan_response(session, plan)


@router.delete("/dental/plans/{plan_id}", status_code=204)
async def delete_plan(
    plan_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    professional = await require_verified_professional(session, user.id, "dentist")
    plan = await _get_plan(session, plan_id)
    if plan.professional_id != professional.id:
        raise ApiError(404, "plan_not_found", "This treatment plan does not exist")
    await session.delete(plan)
    record_audit(session, request, user.id, "dental.plan_delete", "profile", plan.profile_id)
    await session.commit()
    return Response(status_code=204)


@router.patch("/dental/plans/{plan_id}/sittings/{sitting_id}", response_model=SittingResponse)
async def update_sitting(
    plan_id: UUID,
    sitting_id: UUID,
    body: SittingUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> SittingResponse:
    professional = await require_verified_professional(session, user.id, "dentist")
    plan = await _get_plan(session, plan_id)
    if plan.professional_id != professional.id:
        raise ApiError(404, "plan_not_found", "This treatment plan does not exist")
    sitting = await session.get(PlanSitting, sitting_id)
    if sitting is None or sitting.plan_id != plan_id:
        raise ApiError(404, "sitting_not_found", "This sitting does not exist")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(sitting, field, value)
    record_audit(session, request, user.id, "dental.sitting_update", "profile", plan.profile_id)
    await session.commit()
    await session.refresh(sitting)
    return SittingResponse.model_validate(sitting)


@router.get("/dental/recalls/mine", response_model=list[RecallResponse])
async def my_recalls(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[RecallResponse]:
    now = datetime.now(UTC)
    rows = (
        await session.execute(
            select(PlanSitting, TreatmentPlan)
            .join(TreatmentPlan, TreatmentPlan.id == PlanSitting.plan_id)
            .join(Profile, Profile.id == TreatmentPlan.profile_id)
            .where(
                Profile.owner_user_id == user.id,
                Profile.deleted_at.is_(None),
                PlanSitting.status == "scheduled",
                PlanSitting.scheduled_at.is_not(None),
                PlanSitting.scheduled_at >= now,
            )
            .order_by(PlanSitting.scheduled_at)
        )
    ).all()
    return [
        RecallResponse(
            plan_id=plan.id,
            sitting_id=sitting.id,
            profile_id=plan.profile_id,
            title=plan.title,
            sequence=sitting.sequence,
            scheduled_at=aware(sitting.scheduled_at) if sitting.scheduled_at else now,
            procedure=sitting.procedure,
            teeth=list(sitting.teeth or []),
            status=sitting.status,
        )
        for sitting, plan in rows
    ]


@router.get("/clinician/alerts", response_model=list[ClinicianAlertResponse])
async def clinician_alerts(
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> list[ClinicianAlertResponse]:
    professional = await require_verified_professional(session, user.id)
    rows = (
        (
            await session.execute(
                select(ClinicianAlert)
                .where(ClinicianAlert.professional_id == professional.id)
                .order_by(ClinicianAlert.created_at.desc())
            )
        )
        .scalars()
        .all()
    )
    record_audit(session, request, user.id, "clinician.alert_list", "professional", professional.id)
    await session.commit()
    return [ClinicianAlertResponse.model_validate(row) for row in rows]


@router.patch("/clinician/alerts/{alert_id}/read", response_model=ClinicianAlertResponse)
async def read_clinician_alert(
    alert_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ClinicianAlertResponse:
    professional = await require_verified_professional(session, user.id)
    alert = await session.get(ClinicianAlert, alert_id)
    if alert is None or alert.professional_id != professional.id:
        raise ApiError(404, "clinician_alert_not_found", "This alert does not exist")
    alert.status = "read"
    alert.read_at = datetime.now(UTC)
    record_audit(session, request, user.id, "clinician.alert_read", "profile", alert.profile_id)
    await session.commit()
    await session.refresh(alert)
    return ClinicianAlertResponse.model_validate(alert)

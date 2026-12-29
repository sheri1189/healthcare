from collections import Counter
from datetime import UTC, date, datetime, timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.pagination import LimitParam, PageParam, paginate
from app.core.permissions import get_current_user
from app.core.ratelimit import sensitive_limiter
from app.models.clinic import Professional
from app.models.consent import Consent
from app.models.profile import Profile
from app.models.student import (
    College,
    MatchRequest,
    QuotaRequirement,
    StudentCase,
    StudentProfile,
    SupervisorCollege,
)
from app.models.user import User
from app.schemas.student import (
    CaseCreate,
    CaseResponse,
    CaseUpdate,
    CollegeCreate,
    CollegeResponse,
    CollegeUpdate,
    MatchAccept,
    MatchCreate,
    MatchResponse,
    QuotaCreate,
    QuotaResponse,
    QuotaRing,
    QuotaSummary,
    QuotaUpdate,
    ReviewBody,
    StudentMeResponse,
    StudentMeUpdate,
    SupervisorCollegeCreate,
    SupervisorResponse,
)
from app.services.access import aware
from app.services.audit import record_audit
from app.services.pdf_export import build_pdf
from app.services.profiles import get_owned_profile
from app.services.push import send_push

router = APIRouter(tags=["student"])


def _admin(user: User) -> None:
    if user.role != "admin":
        raise ApiError(403, "admin_required", "Only an admin can do this")


async def _professional(
    session: AsyncSession, user_id: UUID, type_: str, verified: bool = True
) -> Professional:
    row = (
        await session.execute(select(Professional).where(Professional.user_id == user_id))
    ).scalar_one_or_none()
    if row is None or row.type != type_:
        raise ApiError(403, f"{type_}_required", f"Only a {type_} can do this")
    if verified and row.status != "verified":
        raise ApiError(403, "professional_not_verified", "Your registration is not verified yet")
    return row


async def _college(session: AsyncSession, college_id: UUID) -> College:
    row = await session.get(College, college_id)
    if row is None or row.deleted_at is not None:
        raise ApiError(404, "college_not_found", "This college does not exist")
    return row


def _college_out(row: College) -> CollegeResponse:
    return CollegeResponse(id=row.id, name=row.name, city=row.city, verified=row.verified)


def _quota_out(row: QuotaRequirement) -> QuotaResponse:
    return QuotaResponse(
        id=row.id,
        college_id=row.college_id,
        year=row.year,
        department=row.department,
        procedure=row.procedure,
        required_count=row.required_count,
    )


@router.get("/colleges", response_model=list[CollegeResponse])
async def list_colleges(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    response: Response,
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[CollegeResponse]:
    rows: list[College] = await paginate(
        session,
        select(College)
        .where(College.verified.is_(True), College.deleted_at.is_(None))
        .order_by(College.name),
        page,
        limit,
        response,
    )
    return [_college_out(row) for row in rows]


@router.post("/admin/colleges", response_model=CollegeResponse, status_code=201)
async def create_college(
    body: CollegeCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CollegeResponse:
    _admin(user)
    row = College(name=body.name.strip(), city=body.city.strip(), verified=body.verified)
    session.add(row)
    await session.flush()
    record_audit(session, request, user.id, "college.create", "college", row.id)
    await session.commit()
    await session.refresh(row)
    return _college_out(row)


@router.get("/admin/colleges", response_model=list[CollegeResponse])
async def admin_colleges(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    response: Response,
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[CollegeResponse]:
    _admin(user)
    rows: list[College] = await paginate(
        session,
        select(College).where(College.deleted_at.is_(None)).order_by(College.name),
        page,
        limit,
        response,
    )
    return [_college_out(row) for row in rows]


@router.patch("/admin/colleges/{college_id}", response_model=CollegeResponse)
async def update_college(
    college_id: UUID,
    body: CollegeUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CollegeResponse:
    _admin(user)
    row = await _college(session, college_id)
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(row, field, value.strip() if isinstance(value, str) else value)
    record_audit(session, request, user.id, "college.update", "college", row.id)
    await session.commit()
    await session.refresh(row)
    return _college_out(row)


@router.delete("/admin/colleges/{college_id}", status_code=204)
async def delete_college(
    college_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    _admin(user)
    row = await _college(session, college_id)
    row.deleted_at = datetime.now(UTC)
    record_audit(session, request, user.id, "college.delete", "college", row.id)
    await session.commit()
    return Response(status_code=204)


@router.post("/admin/quotas", response_model=QuotaResponse, status_code=201)
async def create_quota(
    body: QuotaCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> QuotaResponse:
    _admin(user)
    await _college(session, body.college_id)
    dupe = (
        await session.execute(
            select(QuotaRequirement.id).where(
                QuotaRequirement.college_id == body.college_id,
                QuotaRequirement.year == body.year,
                QuotaRequirement.department == body.department.strip(),
                QuotaRequirement.procedure == body.procedure.strip(),
            )
        )
    ).first()
    if dupe is not None:
        raise ApiError(409, "quota_exists", "This quota already exists")
    row = QuotaRequirement(
        college_id=body.college_id,
        year=body.year,
        department=body.department.strip(),
        procedure=body.procedure.strip(),
        required_count=body.required_count,
    )
    session.add(row)
    await session.flush()
    record_audit(session, request, user.id, "quota.create", "quota_requirement", row.id)
    await session.commit()
    await session.refresh(row)
    return _quota_out(row)


@router.get("/admin/quotas", response_model=list[QuotaResponse])
async def admin_quotas(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    response: Response,
    college_id: UUID | None = None,
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[QuotaResponse]:
    _admin(user)
    query = select(QuotaRequirement).order_by(
        QuotaRequirement.department, QuotaRequirement.procedure
    )
    if college_id is not None:
        query = query.where(QuotaRequirement.college_id == college_id)
    rows: list[QuotaRequirement] = await paginate(session, query, page, limit, response)
    return [_quota_out(row) for row in rows]


async def _quota(session: AsyncSession, quota_id: UUID) -> QuotaRequirement:
    row = await session.get(QuotaRequirement, quota_id)
    if row is None:
        raise ApiError(404, "quota_not_found", "This quota does not exist")
    return row


@router.patch("/admin/quotas/{quota_id}", response_model=QuotaResponse)
async def update_quota(
    quota_id: UUID,
    body: QuotaUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> QuotaResponse:
    _admin(user)
    row = await _quota(session, quota_id)
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(row, field, value.strip() if isinstance(value, str) else value)
    record_audit(session, request, user.id, "quota.update", "quota_requirement", row.id)
    await session.commit()
    await session.refresh(row)
    return _quota_out(row)


@router.delete("/admin/quotas/{quota_id}", status_code=204)
async def delete_quota(
    quota_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    _admin(user)
    row = await _quota(session, quota_id)
    record_audit(session, request, user.id, "quota.delete", "quota_requirement", row.id)
    await session.delete(row)
    await session.commit()
    return Response(status_code=204)


async def _student_profile(session: AsyncSession, user_id: UUID) -> StudentProfile:
    row = (
        await session.execute(select(StudentProfile).where(StudentProfile.user_id == user_id))
    ).scalar_one_or_none()
    if row is None:
        raise ApiError(404, "student_profile_missing", "Set your college and year first")
    return row


@router.put("/student/me", response_model=StudentMeResponse)
async def put_student_me(
    body: StudentMeUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> StudentMeResponse:
    await _professional(session, user.id, "student", verified=False)
    college = await _college(session, body.college_id)
    row = (
        await session.execute(select(StudentProfile).where(StudentProfile.user_id == user.id))
    ).scalar_one_or_none()
    if row is None:
        row = StudentProfile(user_id=user.id, college_id=body.college_id, year=body.year)
        session.add(row)
    else:
        row.college_id = body.college_id
        row.year = body.year
    await session.flush()
    record_audit(session, request, user.id, "student_profile.update", "student_profile", row.id)
    await session.commit()
    return StudentMeResponse(
        user_id=user.id,
        college_id=college.id,
        college_name=college.name,
        college_verified=college.verified,
        year=body.year,
    )


@router.get("/student/me", response_model=StudentMeResponse)
async def get_student_me(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> StudentMeResponse:
    await _professional(session, user.id, "student", verified=False)
    row = await _student_profile(session, user.id)
    college = await _college(session, row.college_id)
    return StudentMeResponse(
        user_id=user.id,
        college_id=college.id,
        college_name=college.name,
        college_verified=college.verified,
        year=row.year,
    )


@router.put("/student/supervisor-colleges", status_code=201)
async def put_supervisor_college(
    body: SupervisorCollegeCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> dict[str, str]:
    await _professional(session, user.id, "supervisor")
    await _college(session, body.college_id)
    existing = (
        await session.execute(
            select(SupervisorCollege).where(
                SupervisorCollege.user_id == user.id,
                SupervisorCollege.college_id == body.college_id,
            )
        )
    ).scalar_one_or_none()
    if existing is None:
        existing = SupervisorCollege(user_id=user.id, college_id=body.college_id)
        session.add(existing)
        await session.flush()
        record_audit(
            session, request, user.id, "supervisor_college.create", "college", body.college_id
        )
        await session.commit()
    return {"status": "linked"}


@router.get("/student/supervisors", response_model=list[SupervisorResponse])
async def list_supervisors(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    college_id: Annotated[UUID | None, Query()] = None,
) -> list[SupervisorResponse]:
    if user.role != "admin":
        professional = (
            await session.execute(select(Professional).where(Professional.user_id == user.id))
        ).scalar_one_or_none()
        if (
            professional is None
            or professional.type not in ("student", "supervisor")
            or professional.status != "verified"
        ):
            raise ApiError(403, "student_required", "Only a student or supervisor can do this")
        if college_id is None and professional.type == "student":
            profile = await _student_profile(session, user.id)
            college_id = profile.college_id
    if college_id is None:
        raise ApiError(422, "college_required", "Choose a college")
    await _college(session, college_id)
    rows = (
        await session.execute(
            select(Professional, Profile.name)
            .join(SupervisorCollege, SupervisorCollege.user_id == Professional.user_id)
            .outerjoin(
                Profile,
                (Profile.owner_user_id == Professional.user_id)
                & (Profile.relation == "self")
                & (Profile.deleted_at.is_(None)),
            )
            .where(
                SupervisorCollege.college_id == college_id,
                Professional.type == "supervisor",
                Professional.status == "verified",
            )
            .order_by(Professional.registration_no)
        )
    ).all()
    return [
        SupervisorResponse(
            id=professional.user_id,
            name=name or professional.registration_no,
            registration_no=professional.registration_no,
            college_id=college_id,
        )
        for professional, name in rows
    ]


async def _case_out(session: AsyncSession, row: StudentCase) -> CaseResponse:
    req = await session.get(QuotaRequirement, row.requirement_id)
    return CaseResponse(
        id=row.id,
        student_id=row.student_id,
        requirement_id=row.requirement_id,
        department=req.department if req else "",
        procedure=req.procedure if req else "",
        anonymized_ref=row.anonymized_ref,
        date=row.date,
        status=row.status,
        supervisor_id=row.supervisor_id,
        remarks=row.remarks,
        created_at=aware(row.created_at),
    )


async def _validate_supervisor(
    session: AsyncSession, supervisor_id: UUID | None, college_id: UUID | None
) -> None:
    if supervisor_id is None:
        return
    await _professional(session, supervisor_id, "supervisor")
    if college_id is not None:
        linked = (
            await session.execute(
                select(SupervisorCollege.id).where(
                    SupervisorCollege.user_id == supervisor_id,
                    SupervisorCollege.college_id == college_id,
                )
            )
        ).first()
        if linked is None:
            raise ApiError(
                403, "supervisor_not_at_college", "This supervisor is not linked to the college"
            )


async def _quota_summary(session: AsyncSession, user: User) -> QuotaSummary:
    await _professional(session, user.id, "student")
    profile = await _student_profile(session, user.id)
    requirements = (
        (
            await session.execute(
                select(QuotaRequirement)
                .where(
                    QuotaRequirement.college_id == profile.college_id,
                    QuotaRequirement.year == profile.year,
                )
                .order_by(QuotaRequirement.department, QuotaRequirement.procedure)
            )
        )
        .scalars()
        .all()
    )
    cases = (
        (
            await session.execute(
                select(StudentCase).where(
                    StudentCase.student_id == user.id, StudentCase.deleted_at.is_(None)
                )
            )
        )
        .scalars()
        .all()
    )
    rings: list[QuotaRing] = []
    for req in requirements:
        approved = sum(1 for c in cases if c.requirement_id == req.id and c.status == "approved")
        pending = sum(1 for c in cases if c.requirement_id == req.id and c.status == "submitted")
        rings.append(
            QuotaRing(
                requirement_id=req.id,
                department=req.department,
                procedure=req.procedure,
                required_count=req.required_count,
                approved_count=approved,
                pending_count=pending,
                remaining_count=max(req.required_count - approved, 0),
            )
        )
    today = date.today()
    upcoming = sorted(
        [c for c in cases if c.date >= today and c.status in ("draft", "submitted")],
        key=lambda c: c.date,
    )[:10]
    week_counts: Counter[str] = Counter()
    for case in cases:
        monday = case.date - timedelta(days=case.date.weekday())
        week_counts[monday.isoformat()] += 1
    return QuotaSummary(
        rings=rings,
        pending_approvals=sum(1 for c in cases if c.status == "submitted"),
        upcoming_cases=[await _case_out(session, c) for c in upcoming],
        cases_per_week=[
            {"week_start": week, "count": week_counts[week]} for week in sorted(week_counts)
        ],
    )


@router.get("/student/quota", response_model=QuotaSummary)
async def student_quota(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> QuotaSummary:
    return await _quota_summary(session, user)


@router.get("/analytics/student", response_model=QuotaSummary)
async def student_analytics(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> QuotaSummary:
    return await _quota_summary(session, user)


@router.post("/student/cases", response_model=CaseResponse, status_code=201)
async def create_case(
    body: CaseCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CaseResponse:
    await _professional(session, user.id, "student")
    profile = await _student_profile(session, user.id)
    req = await _quota(session, body.requirement_id)
    if req.college_id != profile.college_id or req.year != profile.year:
        raise ApiError(403, "quota_not_for_student", "This quota is not for your college or year")
    if body.date > date.today() + timedelta(days=365):
        raise ApiError(422, "invalid_date", "Case date is too far in the future")
    await _validate_supervisor(session, body.supervisor_id, profile.college_id)
    row = StudentCase(
        student_id=user.id,
        requirement_id=body.requirement_id,
        anonymized_ref=body.anonymized_ref,
        date=body.date,
        status=body.status,
        supervisor_id=body.supervisor_id,
        remarks=body.remarks,
    )
    session.add(row)
    await session.flush()
    record_audit(session, request, user.id, "student_case.create", "student_case", row.id)
    await session.commit()
    await session.refresh(row)
    return await _case_out(session, row)


@router.get("/student/cases", response_model=list[CaseResponse])
async def list_cases(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    response: Response,
    status: str | None = None,
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[CaseResponse]:
    await _professional(session, user.id, "student", verified=False)
    query = (
        select(StudentCase)
        .where(StudentCase.student_id == user.id, StudentCase.deleted_at.is_(None))
        .order_by(StudentCase.date.desc())
    )
    if status:
        query = query.where(StudentCase.status == status)
    rows: list[StudentCase] = await paginate(session, query, page, limit, response)
    return [await _case_out(session, row) for row in rows]


@router.get("/student/supervisor/cases", response_model=list[CaseResponse])
async def supervisor_cases(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    response: Response,
    status: str | None = "submitted",
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[CaseResponse]:
    await _professional(session, user.id, "supervisor")
    query = (
        select(StudentCase)
        .where(StudentCase.supervisor_id == user.id, StudentCase.deleted_at.is_(None))
        .order_by(StudentCase.date.desc())
    )
    if status:
        query = query.where(StudentCase.status == status)
    rows: list[StudentCase] = await paginate(session, query, page, limit, response)
    return [await _case_out(session, row) for row in rows]


async def _own_case(session: AsyncSession, user: User, case_id: UUID) -> StudentCase:
    row = await session.get(StudentCase, case_id)
    if row is None or row.deleted_at is not None or row.student_id != user.id:
        raise ApiError(404, "case_not_found", "This case does not exist")
    return row


@router.patch("/student/cases/{case_id}", response_model=CaseResponse)
async def update_case(
    case_id: UUID,
    body: CaseUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CaseResponse:
    await _professional(session, user.id, "student")
    row = await _own_case(session, user, case_id)
    if row.status == "approved":
        raise ApiError(409, "case_approved", "An approved case cannot be edited")
    profile = await _student_profile(session, user.id)
    data = body.model_dump(exclude_unset=True)
    if "supervisor_id" in data:
        await _validate_supervisor(session, data["supervisor_id"], profile.college_id)
    if "requirement_id" in data and data["requirement_id"] is not None:
        req = await _quota(session, data["requirement_id"])
        if req.college_id != profile.college_id or req.year != profile.year:
            raise ApiError(403, "quota_not_for_student", "This quota is not for you")
    for field, value in data.items():
        setattr(row, field, value)
    if row.status == "rejected":
        row.status = "draft"
    record_audit(session, request, user.id, "student_case.update", "student_case", row.id)
    await session.commit()
    await session.refresh(row)
    return await _case_out(session, row)


@router.delete("/student/cases/{case_id}", status_code=204)
async def delete_case(
    case_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    await _professional(session, user.id, "student", verified=False)
    row = await _own_case(session, user, case_id)
    if row.status == "approved":
        raise ApiError(409, "case_approved", "An approved case cannot be deleted")
    row.deleted_at = datetime.now(UTC)
    record_audit(session, request, user.id, "student_case.delete", "student_case", row.id)
    await session.commit()
    return Response(status_code=204)


@router.post("/student/cases/{case_id}/submit", response_model=CaseResponse)
async def submit_case(
    case_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CaseResponse:
    await _professional(session, user.id, "student")
    row = await _own_case(session, user, case_id)
    if row.supervisor_id is None:
        raise ApiError(422, "supervisor_required", "Choose a supervisor before submitting")
    if row.status not in ("draft", "rejected"):
        raise ApiError(409, "case_not_submittable", "This case cannot be submitted now")
    row.status = "submitted"
    record_audit(session, request, user.id, "student_case.submit", "student_case", row.id)
    await session.commit()
    await session.refresh(row)
    return await _case_out(session, row)


async def _review_case(
    case_id: UUID,
    body: ReviewBody,
    request: Request,
    user: User,
    session: AsyncSession,
    approve: bool,
) -> CaseResponse:
    await _professional(session, user.id, "supervisor")
    row = await session.get(StudentCase, case_id)
    if row is None or row.deleted_at is not None:
        raise ApiError(404, "case_not_found", "This case does not exist")
    if row.supervisor_id != user.id:
        raise ApiError(403, "not_assigned_supervisor", "Only the assigned supervisor can review")
    if row.status != "submitted":
        raise ApiError(409, "case_not_submitted", "This case is not awaiting review")
    row.status = "approved" if approve else "rejected"
    row.remarks = body.remarks if body.remarks is not None else row.remarks
    row.reviewed_at = datetime.now(UTC)
    record_audit(
        session,
        request,
        user.id,
        "student_case.approve" if approve else "student_case.reject",
        "student_case",
        row.id,
    )
    await session.commit()
    await session.refresh(row)
    await send_push(session, row.student_id, "You have an update", "student_case_review")
    return await _case_out(session, row)


@router.post("/student/cases/{case_id}/approve", response_model=CaseResponse)
async def approve_case(
    case_id: UUID,
    body: ReviewBody,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CaseResponse:
    return await _review_case(case_id, body, request, user, session, True)


@router.post("/student/cases/{case_id}/reject", response_model=CaseResponse)
async def reject_case(
    case_id: UUID,
    body: ReviewBody,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> CaseResponse:
    return await _review_case(case_id, body, request, user, session, False)


@router.get("/student/logbook.pdf")
async def logbook_pdf(
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    summary = await _quota_summary(session, user)
    cases = (
        (
            await session.execute(
                select(StudentCase)
                .where(StudentCase.student_id == user.id, StudentCase.deleted_at.is_(None))
                .order_by(StudentCase.date)
            )
        )
        .scalars()
        .all()
    )
    lines = ["Shifora student logbook", ""]
    lines.append("Quota summary")
    for ring in summary.rings:
        lines.append(
            f"{ring.department} - {ring.procedure}: "
            f"{ring.approved_count}/{ring.required_count} approved, "
            f"{ring.pending_count} pending"
        )
    lines.extend(["", "Cases"])
    for case in cases:
        out = await _case_out(session, case)
        lines.append(
            f"{case.date.isoformat()} {out.department} {out.procedure} "
            f"ref {case.anonymized_ref} {case.status}"
        )
    record_audit(session, request, user.id, "student_logbook.export", "student_case", None)
    await session.commit()
    return Response(
        content=build_pdf(lines),
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="shifora-logbook.pdf"'},
    )


async def _match_out(
    session: AsyncSession, row: MatchRequest, reveal: bool = False
) -> MatchResponse:
    college = await session.get(College, row.college_id)
    profile_name = None
    profile_id = None
    if reveal:
        profile = await session.get(Profile, row.profile_id)
        profile_id = row.profile_id
        profile_name = profile.name if profile else None
    return MatchResponse(
        id=row.id,
        procedure=row.procedure,
        city=row.city,
        college_id=row.college_id,
        college_name=college.name if college else "",
        clinic_id=row.clinic_id,
        status=row.status,
        student_id=row.student_id,
        supervisor_id=row.supervisor_id,
        profile_id=profile_id,
        profile_name=profile_name,
        created_at=aware(row.created_at),
    )


@router.post("/student/match-requests", response_model=MatchResponse, status_code=201)
async def create_match(
    body: MatchCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> MatchResponse:
    sensitive_limiter.check(user.id)
    profile = await get_owned_profile(session, user.id, body.profile_id)
    college = await _college(session, body.college_id)
    if not college.verified:
        raise ApiError(403, "college_not_verified", "This college is not verified")
    consent = (
        await session.execute(
            select(Consent.id).where(
                Consent.user_id == user.id,
                Consent.type == "student_matching",
                Consent.revoked_at.is_(None),
            )
        )
    ).first()
    if consent is None:
        raise ApiError(403, "consent_required", "Student matching consent is required")
    row = MatchRequest(
        profile_id=profile.id,
        patient_user_id=user.id,
        college_id=body.college_id,
        clinic_id=body.clinic_id,
        procedure=body.procedure.strip(),
        city=body.city.strip(),
    )
    session.add(row)
    await session.flush()
    record_audit(session, request, user.id, "match_request.create", "match_request", row.id)
    await session.commit()
    await session.refresh(row)
    return await _match_out(session, row, reveal=True)


@router.get("/student/matches", response_model=list[MatchResponse])
async def list_matches(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    response: Response,
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[MatchResponse]:
    await _professional(session, user.id, "student")
    profile = await _student_profile(session, user.id)
    college = await _college(session, profile.college_id)
    if not college.verified:
        raise ApiError(403, "college_not_verified", "Your college is not verified")
    rows: list[MatchRequest] = await paginate(
        session,
        select(MatchRequest)
        .where(
            MatchRequest.status == "open",
            MatchRequest.college_id == profile.college_id,
            MatchRequest.deleted_at.is_(None),
        )
        .order_by(MatchRequest.created_at),
        page,
        limit,
        response,
    )
    return [await _match_out(session, row) for row in rows]


@router.get("/student/match-requests/mine", response_model=list[MatchResponse])
async def my_matches(
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    response: Response,
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[MatchResponse]:
    rows: list[MatchRequest] = await paginate(
        session,
        select(MatchRequest)
        .where(
            MatchRequest.patient_user_id == user.id,
            MatchRequest.deleted_at.is_(None),
        )
        .order_by(MatchRequest.created_at.desc()),
        page,
        limit,
        response,
    )
    return [await _match_out(session, row, reveal=True) for row in rows]


async def _match(session: AsyncSession, match_id: UUID) -> MatchRequest:
    row = await session.get(MatchRequest, match_id)
    if row is None or row.deleted_at is not None:
        raise ApiError(404, "match_not_found", "This match does not exist")
    return row


@router.post("/student/matches/{match_id}/accept", response_model=MatchResponse)
async def accept_match(
    match_id: UUID,
    body: MatchAccept,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> MatchResponse:
    await _professional(session, user.id, "student")
    profile = await _student_profile(session, user.id)
    college = await _college(session, profile.college_id)
    if not college.verified:
        raise ApiError(403, "college_not_verified", "Your college is not verified")
    row = await _match(session, match_id)
    if row.college_id != profile.college_id:
        raise ApiError(403, "match_not_for_college", "This match is for another college")
    if row.status != "open":
        raise ApiError(409, "match_not_open", "This match is no longer open")
    await _validate_supervisor(session, body.supervisor_id, row.college_id)
    row.status = "matched"
    row.student_id = user.id
    row.supervisor_id = body.supervisor_id
    record_audit(session, request, user.id, "match_request.accept", "match_request", row.id)
    await session.commit()
    await session.refresh(row)
    await send_push(session, row.patient_user_id, "You have an update", "student_match")
    return await _match_out(session, row)


@router.post("/student/matches/{match_id}/confirm", response_model=MatchResponse)
async def confirm_match(
    match_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> MatchResponse:
    row = await _match(session, match_id)
    if row.patient_user_id != user.id:
        raise ApiError(403, "not_match_patient", "Only the patient can confirm this match")
    if row.status != "matched":
        raise ApiError(409, "match_not_matched", "This match is not awaiting confirmation")
    row.status = "confirmed"
    row.confirmed_at = datetime.now(UTC)
    record_audit(session, request, user.id, "match_request.confirm", "match_request", row.id)
    await session.commit()
    await session.refresh(row)
    if row.student_id:
        await send_push(session, row.student_id, "You have an update", "student_match")
    return await _match_out(session, row, reveal=True)


@router.get("/student/matches/{match_id}", response_model=MatchResponse)
async def get_match(
    match_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> MatchResponse:
    row = await _match(session, match_id)
    is_patient = row.patient_user_id == user.id
    is_party = user.id in (row.student_id, row.supervisor_id)
    if not is_patient and not is_party:
        await _professional(session, user.id, "student")
        profile = await _student_profile(session, user.id)
        if row.status != "open" or row.college_id != profile.college_id:
            raise ApiError(404, "match_not_found", "This match does not exist")
    reveal = is_patient or (is_party and row.status in ("confirmed", "completed"))
    if reveal and not is_patient:
        record_audit(
            session, request, user.id, "match_request.identity_read", "match_request", row.id
        )
        await session.commit()
    return await _match_out(session, row, reveal=reveal)


@router.post("/student/matches/{match_id}/cancel", response_model=MatchResponse)
async def cancel_match(
    match_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> MatchResponse:
    row = await _match(session, match_id)
    if user.id not in (row.patient_user_id, row.student_id, row.supervisor_id):
        raise ApiError(403, "not_match_party", "Only a match party can cancel")
    if row.status in ("cancelled", "completed"):
        raise ApiError(409, "match_closed", "This match is already closed")
    row.status = "cancelled"
    record_audit(session, request, user.id, "match_request.cancel", "match_request", row.id)
    await session.commit()
    await session.refresh(row)
    return await _match_out(session, row, reveal=row.patient_user_id == user.id)

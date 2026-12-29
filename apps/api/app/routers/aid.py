from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.pagination import LimitParam, PageParam, paginate
from app.core.permissions import get_current_user
from app.models.network import AidProgram
from app.models.user import User
from app.schemas.network import AidProgramCreate, AidProgramResponse, AidProgramUpdate
from app.services.audit import record_audit

router = APIRouter(tags=["aid"])


def require_admin(user: User) -> None:
    if user.role != "admin":
        raise ApiError(403, "admin_required", "Only an admin can do this")


async def _get_aid_program(session: AsyncSession, aid_id: UUID) -> AidProgram:
    program = await session.get(AidProgram, aid_id)
    if program is None or program.deleted_at is not None:
        raise ApiError(404, "aid_program_not_found", "This aid program does not exist")
    return program


@router.get("/aid", response_model=list[AidProgramResponse])
async def list_aid_programs(
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    q: Annotated[str | None, Query()] = None,
    city: Annotated[str | None, Query()] = None,
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[AidProgramResponse]:
    query = select(AidProgram).where(AidProgram.deleted_at.is_(None))
    if city:
        query = query.where(func.lower(AidProgram.city) == city.strip().lower())
    if q:
        needle = q.strip().lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        pattern = f"%{needle}%"
        query = query.where(
            or_(
                func.lower(AidProgram.name).like(pattern, escape="\\"),
                func.lower(AidProgram.eligibility).like(pattern, escape="\\"),
            )
        )
    rows: list[AidProgram] = await paginate(
        session, query.order_by(AidProgram.name), page, limit, response
    )
    return [AidProgramResponse.model_validate(row) for row in rows]


@router.post("/admin/aid", response_model=AidProgramResponse, status_code=201)
async def create_aid_program(
    body: AidProgramCreate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AidProgramResponse:
    require_admin(user)
    program = AidProgram(**body.model_dump())
    session.add(program)
    await session.flush()
    record_audit(session, request, user.id, "aid.create", "aid_program", program.id)
    await session.commit()
    await session.refresh(program)
    return AidProgramResponse.model_validate(program)


@router.patch("/admin/aid/{aid_id}", response_model=AidProgramResponse)
async def update_aid_program(
    aid_id: UUID,
    body: AidProgramUpdate,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AidProgramResponse:
    require_admin(user)
    program = await _get_aid_program(session, aid_id)
    for field, value in body.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(program, field, value)
    record_audit(session, request, user.id, "aid.update", "aid_program", program.id)
    await session.commit()
    await session.refresh(program)
    return AidProgramResponse.model_validate(program)


@router.delete("/admin/aid/{aid_id}", status_code=204)
async def delete_aid_program(
    aid_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> Response:
    require_admin(user)
    program = await _get_aid_program(session, aid_id)
    program.deleted_at = datetime.now(UTC)
    record_audit(session, request, user.id, "aid.delete", "aid_program", program.id)
    await session.commit()
    return Response(status_code=204)


@router.get("/admin/aid", response_model=list[AidProgramResponse])
async def admin_list_aid_programs(
    response: Response,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    page: PageParam = 1,
    limit: LimitParam = 50,
) -> list[AidProgramResponse]:
    require_admin(user)
    rows: list[AidProgram] = await paginate(
        session,
        select(AidProgram)
        .where(AidProgram.deleted_at.is_(None))
        .order_by(AidProgram.created_at.desc()),
        page,
        limit,
        response,
    )
    return [AidProgramResponse.model_validate(row) for row in rows]

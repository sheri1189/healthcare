from typing import Annotated

from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.permissions import get_current_user
from app.models.user import User
from app.schemas.duplicates import DuplicateCheckRequest, DuplicateCheckResponse
from app.services.audit import record_audit
from app.services.duplicates import check_duplicates
from app.services.profiles import get_owned_profile

router = APIRouter(prefix="/duplicates", tags=["duplicates"])


@router.post("/check", response_model=DuplicateCheckResponse)
async def check(
    body: DuplicateCheckRequest,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> DuplicateCheckResponse:
    await get_owned_profile(session, user.id, body.profile_id)
    result = await check_duplicates(session, body.profile_id, body.names)
    record_audit(session, request, user.id, "duplicates.check", "profile", body.profile_id)
    await session.commit()
    return result

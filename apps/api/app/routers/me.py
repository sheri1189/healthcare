from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import AuthUser, get_auth_user
from app.core.db import get_session
from app.core.permissions import get_current_user
from app.models.user import User
from app.schemas.account import MeResponse, MeUpdate, OnboardRequest
from app.services.profiles import ensure_self_profile

router = APIRouter(prefix="/me", tags=["account"])


def _response(user: User, email: str | None) -> MeResponse:
    response = MeResponse.model_validate(user)
    response.email = email
    return response


@router.get("", response_model=MeResponse)
async def read_me(
    auth_user: Annotated[AuthUser, Depends(get_auth_user)],
    user: Annotated[User, Depends(get_current_user)],
) -> MeResponse:
    return _response(user, auth_user.email)


@router.post("/onboard", response_model=MeResponse)
async def onboard(
    body: OnboardRequest,
    auth_user: Annotated[AuthUser, Depends(get_auth_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> MeResponse:
    existing = await session.get(User, auth_user.id)
    if existing is not None and existing.deleted_at is None:
        return _response(existing, auth_user.email)
    if existing is not None:
        await session.delete(existing)
        await session.flush()
    user = User(
        id=auth_user.id,
        role=body.role,
        language=body.language,
        theme=body.theme,
        status="active",
        age_confirmed_at=datetime.now(UTC),
    )
    session.add(user)
    await session.flush()
    await ensure_self_profile(session, user, auth_user.email)
    await session.commit()
    await session.refresh(user)
    return _response(user, auth_user.email)


@router.patch("", response_model=MeResponse)
async def update_me(
    body: MeUpdate,
    auth_user: Annotated[AuthUser, Depends(get_auth_user)],
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> MeResponse:
    if body.language is not None:
        user.language = body.language
    if body.theme is not None:
        user.theme = body.theme
    await session.commit()
    await session.refresh(user)
    return _response(user, auth_user.email)

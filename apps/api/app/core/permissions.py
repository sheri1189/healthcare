from typing import Annotated

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import AuthUser, get_auth_user
from app.core.db import get_session
from app.core.errors import ApiError
from app.models.user import User


async def get_current_user(
    auth_user: Annotated[AuthUser, Depends(get_auth_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> User:
    user = await session.get(User, auth_user.id)
    if user is None or user.deleted_at is not None:
        raise ApiError(404, "not_onboarded", "Finish setting up your account first")
    if user.status == "suspended":
        raise ApiError(403, "suspended", "This account is suspended")
    return user

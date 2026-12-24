from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError
from app.models.profile import Profile
from app.models.user import User


def default_name(email: str | None) -> str:
    if email and "@" in email:
        local = email.split("@", 1)[0].strip()
        if local:
            return local[:120]
    return "Me"


async def ensure_self_profile(session: AsyncSession, user: User, email: str | None) -> Profile:
    result = await session.execute(
        select(Profile).where(
            Profile.owner_user_id == user.id,
            Profile.relation == "self",
            Profile.deleted_at.is_(None),
        )
    )
    existing = result.scalar_one_or_none()
    if existing is not None:
        return existing
    profile = Profile(
        owner_user_id=user.id,
        name=default_name(email),
        relation="self",
        allergies=[],
        conditions=[],
        emergency_contacts=[],
    )
    session.add(profile)
    await session.flush()
    return profile


async def get_owned_profile(session: AsyncSession, user_id: UUID, profile_id: UUID) -> Profile:
    profile = await session.get(Profile, profile_id)
    if profile is None or profile.deleted_at is not None or profile.owner_user_id != user_id:
        raise ApiError(404, "profile_not_found", "This profile does not exist")
    return profile

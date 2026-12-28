import hashlib
import secrets
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import ColumnElement, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError
from app.models.access import ProfileAccess
from app.models.profile import Profile

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 10


def new_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))


def normalize_code(code: str) -> str:
    return code.strip().upper().replace("-", "").replace(" ", "")


def hash_code(code: str) -> str:
    return hashlib.sha256(normalize_code(code).encode()).hexdigest()


def aware(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def is_active(grant: ProfileAccess, now: datetime) -> bool:
    if grant.grantee_user_id is None or grant.revoked_at is not None:
        return False
    return grant.expires_at is None or aware(grant.expires_at) > now


def active_grant_conditions(now: datetime) -> list[ColumnElement[bool]]:
    return [
        ProfileAccess.grantee_user_id.is_not(None),
        ProfileAccess.revoked_at.is_(None),
        or_(ProfileAccess.expires_at.is_(None), ProfileAccess.expires_at > now),
    ]


async def get_readable_profile(
    session: AsyncSession, user_id: UUID, profile_id: UUID, now: datetime | None = None
) -> Profile:
    profile = await session.get(Profile, profile_id)
    if profile is None or profile.deleted_at is not None:
        raise ApiError(404, "profile_not_found", "This profile does not exist")
    if profile.owner_user_id == user_id:
        return profile
    moment = now or datetime.now(UTC)
    grant = (
        await session.execute(
            select(ProfileAccess).where(
                ProfileAccess.profile_id == profile_id,
                ProfileAccess.grantee_user_id == user_id,
                *active_grant_conditions(moment),
            )
        )
    ).scalar_one_or_none()
    if grant is None:
        raise ApiError(404, "profile_not_found", "This profile does not exist")
    return profile


async def has_manage_access(
    session: AsyncSession, user_id: UUID, profile_id: UUID, now: datetime | None = None
) -> bool:
    moment = now or datetime.now(UTC)
    grant = (
        await session.execute(
            select(ProfileAccess.id).where(
                ProfileAccess.profile_id == profile_id,
                ProfileAccess.grantee_user_id == user_id,
                ProfileAccess.scope == "manage",
                *active_grant_conditions(moment),
            )
        )
    ).first()
    return grant is not None

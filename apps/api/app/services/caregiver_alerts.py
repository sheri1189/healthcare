import logging
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.access import CaregiverAlert, ProfileAccess
from app.models.consent import Consent
from app.models.profile import Profile
from app.models.user import User
from app.services.access import active_grant_conditions, aware
from app.services.dose_list import build_doses
from app.services.push import send_caregiver_push

MAX_LOOKBACK_MINUTES = 3 * 24 * 60

logger = logging.getLogger("shifora.caregiver_alerts")


async def has_alert_consent(session: AsyncSession, user_id: UUID) -> bool:
    found = (
        await session.execute(
            select(Consent.id).where(
                Consent.user_id == user_id,
                Consent.type == "caregiver_alerts",
                Consent.revoked_at.is_(None),
            )
        )
    ).first()
    return found is not None


async def scan_missed_doses(session: AsyncSession, now: datetime, delay_minutes: int) -> int:
    grants = (
        await session.execute(
            select(ProfileAccess, Profile, User)
            .join(Profile, Profile.id == ProfileAccess.profile_id)
            .join(User, User.id == Profile.owner_user_id)
            .where(*active_grant_conditions(now), Profile.deleted_at.is_(None))
        )
    ).all()
    created = 0
    notify: set[UUID] = set()
    for grant, profile, owner in grants:
        if grant.grantee_user_id is None or not await has_alert_consent(session, owner.id):
            continue
        owner_delay = owner.caregiver_alert_delay_minutes or delay_minutes
        cutoff = now - timedelta(minutes=owner_delay)
        lookback = min(max(24 * 60, owner_delay + 60), MAX_LOOKBACK_MINUTES)
        earliest = now - timedelta(minutes=lookback)
        doses = await build_doses(
            session,
            profile.id,
            (earliest - timedelta(days=1)).date(),
            now.date() + timedelta(days=1),
            now,
        )
        for dose in doses:
            due_at = aware(dose.due_at)
            if dose.status not in ("due", "missed") or not earliest <= due_at <= cutoff:
                continue
            exists = (
                await session.execute(
                    select(CaregiverAlert.id).where(
                        CaregiverAlert.grantee_user_id == grant.grantee_user_id,
                        CaregiverAlert.schedule_id == dose.schedule_id,
                        CaregiverAlert.due_at == due_at,
                    )
                )
            ).first()
            if exists is not None:
                continue
            synced = owner.last_synced_at is not None and aware(owner.last_synced_at) >= due_at
            session.add(
                CaregiverAlert(
                    profile_id=profile.id,
                    grantee_user_id=grant.grantee_user_id,
                    schedule_id=dose.schedule_id,
                    due_at=due_at,
                    kind="missed" if synced else "not_synced",
                )
            )
            created += 1
            notify.add(grant.grantee_user_id)
    await session.commit()
    if notify and get_settings().push_enabled:
        for grantee_id in notify:
            try:
                await send_caregiver_push(session, grantee_id)
            except Exception:
                logger.warning("caregiver push failed")
    return created


def now_utc() -> datetime:
    return datetime.now(UTC)

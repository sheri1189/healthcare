from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas.analytics import AdherenceDay, AdherenceTotals, PatientAnalytics
from app.services.dose_list import build_doses
from app.services.dosing import KARACHI, karachi_today

CHUNK_DAYS = 31


def compute_streak(daily: list[AdherenceDay]) -> int:
    streak = 0
    for entry in reversed(daily):
        resolved = entry.taken + entry.skipped + entry.missed
        if entry.skipped or entry.missed:
            break
        if resolved == 0:
            if entry.due and entry.day == daily[-1].day:
                continue
            if entry.due:
                break
            continue
        streak += 1
    return streak


def adherence_percent(totals: AdherenceTotals) -> int | None:
    resolved = totals.taken + totals.skipped + totals.missed
    if resolved == 0:
        return None
    return round(totals.taken * 100 / resolved)


async def patient_analytics(
    session: AsyncSession, profile_id: UUID, days: int, now: datetime | None = None
) -> PatientAnalytics:
    moment = now or datetime.now(UTC)
    to_day = karachi_today(moment)
    from_day = to_day - timedelta(days=days - 1)
    counts: dict[date, dict[str, int]] = defaultdict(
        lambda: {"taken": 0, "skipped": 0, "missed": 0, "due": 0}
    )
    cursor = from_day
    while cursor <= to_day:
        chunk_end = min(cursor + timedelta(days=CHUNK_DAYS - 1), to_day)
        for dose in await build_doses(session, profile_id, cursor, chunk_end, moment):
            counts[dose.due_at.astimezone(KARACHI).date()][dose.status] += 1
        cursor = chunk_end + timedelta(days=1)
    daily = [
        AdherenceDay(day=day, **counts[day])
        for day in (from_day + timedelta(days=offset) for offset in range(days))
    ]
    totals = AdherenceTotals(
        taken=sum(entry.taken for entry in daily),
        skipped=sum(entry.skipped for entry in daily),
        missed=sum(entry.missed for entry in daily),
        due=sum(entry.due for entry in daily),
    )
    return PatientAnalytics(
        days=days,
        from_date=from_day,
        to_date=to_day,
        daily=daily,
        totals=totals,
        adherence_percent=adherence_percent(totals),
        streak_days=compute_streak(daily),
    )

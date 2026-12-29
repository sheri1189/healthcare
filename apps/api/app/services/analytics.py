from collections import Counter, defaultdict
from datetime import UTC, date, datetime, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.clinic import Appointment, QueueToken, Visit
from app.models.followup import Followup
from app.schemas.analytics import AdherenceDay, AdherenceTotals, PatientAnalytics
from app.schemas.clinic import ClinicAnalytics
from app.services.access import aware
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


async def clinic_analytics(session: AsyncSession, clinic_id: UUID, days: int) -> ClinicAnalytics:

    today = karachi_today()
    from_day = today - timedelta(days=days - 1)
    visits = list(
        (
            await session.execute(
                select(Visit).where(Visit.clinic_id == clinic_id, Visit.date >= from_day)
            )
        )
        .scalars()
        .all()
    )
    appointments = list(
        (await session.execute(select(Appointment).where(Appointment.clinic_id == clinic_id)))
        .scalars()
        .all()
    )
    appointments = [
        row for row in appointments if aware(row.starts_at).astimezone(KARACHI).date() >= from_day
    ]
    tokens = list(
        (
            await session.execute(
                select(QueueToken).where(
                    QueueToken.clinic_id == clinic_id, QueueToken.date >= from_day
                )
            )
        )
        .scalars()
        .all()
    )
    waits = [
        (aware(row.called_at) - aware(row.created_at)).total_seconds() / 60
        for row in tokens
        if row.called_at is not None
    ]
    profile_ids = {visit.profile_id for visit in visits}
    followups: list[Followup] = []
    if profile_ids:
        followups = list(
            (await session.execute(select(Followup).where(Followup.profile_id.in_(profile_ids))))
            .scalars()
            .all()
        )
    per_day = Counter(visit.date for visit in visits)
    outcomes = Counter(row.answer for row in followups if row.answer is not None)
    return ClinicAnalytics(
        clinic_id=clinic_id,
        days=days,
        waiting_count=sum(1 for row in tokens if row.date == today and row.status == "waiting"),
        avg_wait_minutes=round(sum(waits) / len(waits), 1) if waits else None,
        seen_today=sum(1 for row in tokens if row.date == today and row.status == "done"),
        no_shows=sum(1 for row in appointments if row.status == "no_show"),
        followups_due=sum(
            1 for row in followups if row.answered_at is None and row.due_on <= today
        ),
        patients_per_day=[
            {
                "date": (from_day + timedelta(days=offset)).isoformat(),
                "count": per_day.get(from_day + timedelta(days=offset), 0),
            }
            for offset in range(days)
        ],
        visit_types=[
            {"type": kind, "count": count}
            for kind, count in Counter(visit.type for visit in visits).items()
        ],
        peak_hours=[
            {"hour": hour, "count": count}
            for hour, count in sorted(
                Counter(
                    aware(row.starts_at).astimezone(KARACHI).hour for row in appointments
                ).items()
            )
        ],
        followup_outcomes=[
            {"answer": answer, "count": outcomes.get(answer, 0)}
            for answer in ("better", "same", "worse")
        ],
    )

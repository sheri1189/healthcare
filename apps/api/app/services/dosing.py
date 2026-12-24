from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

KARACHI = ZoneInfo("Asia/Karachi")
MISSED_AFTER = timedelta(hours=2)
FUTURE_TOLERANCE = timedelta(hours=2)

TIMES_PER_DAY = {"once_daily": 1, "twice_daily": 2, "thrice_daily": 3}
VALID_INTERVALS = (1, 2, 3, 4, 6, 8, 12)


def parse_time(value: str) -> time:
    hours, minutes = value.split(":")
    return time(int(hours), int(minutes))


def local_to_utc(day: date, at: time) -> datetime:
    return datetime.combine(day, at, tzinfo=KARACHI).astimezone(UTC)


def karachi_today(now: datetime | None = None) -> date:
    return (now or datetime.now(UTC)).astimezone(KARACHI).date()


def end_date_for(start: date, duration_days: int | None) -> date | None:
    if duration_days is None:
        return None
    return start + timedelta(days=duration_days - 1)


def required_time_count(frequency: str) -> int:
    if frequency in TIMES_PER_DAY:
        return TIMES_PER_DAY[frequency]
    if frequency in ("every_n_hours", "weekly"):
        return 1
    return 0


def occurrences(
    *,
    frequency: str,
    times: list[str],
    interval_hours: int | None,
    weekday: int | None,
    start_date: date,
    end_date: date | None,
    from_utc: datetime,
    to_utc: datetime,
) -> list[datetime]:
    if frequency == "as_needed" or not times or to_utc <= from_utc:
        return []
    result: list[datetime] = []
    if frequency == "every_n_hours":
        if interval_hours is None:
            return []
        step = timedelta(hours=interval_hours)
        first = local_to_utc(start_date, parse_time(times[0]))
        k = 0
        if from_utc > first:
            k = int((from_utc - first) / step)
        due = first + k * step
        while due < to_utc:
            local_day = due.astimezone(KARACHI).date()
            if end_date is not None and local_day > end_date:
                break
            if due >= from_utc and due >= first:
                result.append(due)
            due += step
        return result

    day = max(start_date, from_utc.astimezone(KARACHI).date() - timedelta(days=1))
    last_day = to_utc.astimezone(KARACHI).date()
    if end_date is not None:
        last_day = min(last_day, end_date)
    parsed = sorted(parse_time(item) for item in times)
    while day <= last_day:
        if frequency != "weekly" or day.weekday() == weekday:
            for at in parsed:
                due = local_to_utc(day, at)
                if from_utc <= due < to_utc:
                    result.append(due)
        day += timedelta(days=1)
    return result


def status_for(logged: str | None, due_at: datetime, now: datetime) -> str:
    if logged is not None:
        return logged
    if now > due_at + MISSED_AFTER:
        return "missed"
    return "due"

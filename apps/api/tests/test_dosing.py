from datetime import UTC, date, datetime

from app.services.dosing import occurrences, status_for


def at(day: int, hour: int, minute: int = 0, month: int = 3) -> datetime:
    return datetime(2026, month, day, hour, minute, tzinfo=UTC)


def run(**overrides: object) -> list[datetime]:
    base: dict[str, object] = {
        "frequency": "twice_daily",
        "times": ["08:00", "20:00"],
        "interval_hours": None,
        "weekday": None,
        "start_date": date(2026, 3, 10),
        "end_date": None,
        "from_utc": at(9, 19),
        "to_utc": at(11, 19),
    }
    base.update(overrides)
    return occurrences(**base)  # type: ignore[arg-type]


def test_twice_daily_uses_karachi_time() -> None:
    assert run() == [at(10, 3), at(10, 15), at(11, 3), at(11, 15)]


def test_once_and_thrice_daily() -> None:
    assert run(frequency="once_daily", times=["09:30"]) == [at(10, 4, 30), at(11, 4, 30)]
    assert len(run(frequency="thrice_daily", times=["08:00", "14:00", "20:00"])) == 6


def test_start_and_end_dates_are_respected() -> None:
    assert run(start_date=date(2026, 3, 11)) == [at(11, 3), at(11, 15)]
    assert run(end_date=date(2026, 3, 10)) == [at(10, 3), at(10, 15)]


def test_every_n_hours_runs_on_a_continuous_timeline() -> None:
    result = run(
        frequency="every_n_hours",
        times=["08:00"],
        interval_hours=8,
        from_utc=at(10, 0),
        to_utc=at(11, 3),
    )
    assert result == [at(10, 3), at(10, 11), at(10, 19)]


def test_every_n_hours_never_before_first_dose() -> None:
    result = run(
        frequency="every_n_hours",
        times=["08:00"],
        interval_hours=6,
        from_utc=at(9, 0),
        to_utc=at(10, 10),
    )
    assert result[0] == at(10, 3)


def test_every_n_hours_stops_after_end_date() -> None:
    result = run(
        frequency="every_n_hours",
        times=["08:00"],
        interval_hours=12,
        end_date=date(2026, 3, 10),
        from_utc=at(9, 0),
        to_utc=at(14, 0),
    )
    assert result == [at(10, 3), at(10, 15)]


def test_weekly_only_on_chosen_weekday() -> None:
    assert date(2026, 3, 10).weekday() == 1
    result = run(
        frequency="weekly",
        times=["08:00"],
        weekday=1,
        from_utc=at(9, 0),
        to_utc=at(25, 0),
    )
    assert result == [at(10, 3), at(17, 3), at(24, 3)]


def test_as_needed_creates_no_reminders() -> None:
    assert run(frequency="as_needed", times=[]) == []


def test_empty_or_inverted_range() -> None:
    assert run(from_utc=at(11, 0), to_utc=at(10, 0)) == []


def test_status_rules() -> None:
    due = at(10, 3)
    assert status_for(None, due, at(10, 4)) == "due"
    assert status_for(None, due, at(10, 5)) == "due"
    assert status_for(None, due, at(10, 5, 1)) == "missed"
    assert status_for("taken", due, at(12, 0)) == "taken"
    assert status_for("skipped", due, at(10, 3)) == "skipped"

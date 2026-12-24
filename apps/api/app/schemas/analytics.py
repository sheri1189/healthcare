from datetime import date

from pydantic import BaseModel


class AdherenceDay(BaseModel):
    day: date
    taken: int
    skipped: int
    missed: int
    due: int


class AdherenceTotals(BaseModel):
    taken: int
    skipped: int
    missed: int
    due: int


class PatientAnalytics(BaseModel):
    days: int
    from_date: date
    to_date: date
    daily: list[AdherenceDay]
    totals: AdherenceTotals
    adherence_percent: int | None
    streak_days: int

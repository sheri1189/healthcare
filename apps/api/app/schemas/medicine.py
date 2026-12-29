from datetime import date, datetime
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.schemas.duplicates import DuplicateAlert
from app.services.dosing import VALID_INTERVALS, required_time_count

Frequency = Literal[
    "once_daily", "twice_daily", "thrice_daily", "every_n_hours", "weekly", "as_needed"
]
Timing = Literal["before_food", "after_food", "with_food", "any"]
DoseStatus = Literal["taken", "skipped"]
DoseState = Literal["due", "taken", "skipped", "missed"]
ConfirmableField = Literal[
    "name",
    "strength",
    "frequency",
    "timing",
    "duration_days",
    "times",
    "interval_hours",
    "weekday",
]
TimeOfDay = Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]
MedicineName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)
]
Strength = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]


class ItemFields(BaseModel):
    name: MedicineName
    strength: Strength | None = None
    frequency: Frequency
    times: list[TimeOfDay] = Field(default_factory=list, max_length=3)
    interval_hours: int | None = None
    weekday: int | None = Field(default=None, ge=0, le=6)
    timing: Timing | None = None
    duration_days: int | None = Field(default=None, ge=1, le=365)
    quantity: int | None = Field(default=None, ge=1, le=10000)
    start_date: date | None = None

    @model_validator(mode="after")
    def check_schedule(self) -> Self:
        if len(set(self.times)) != len(self.times):
            raise ValueError("times must be different from each other")
        if len(self.times) != required_time_count(self.frequency):
            raise ValueError("the number of times does not match the frequency")
        if self.frequency == "every_n_hours" and self.interval_hours not in VALID_INTERVALS:
            raise ValueError("interval_hours must divide a day evenly")
        if self.frequency != "every_n_hours" and self.interval_hours is not None:
            raise ValueError("interval_hours is only for every_n_hours")
        if self.frequency == "weekly" and self.weekday is None:
            raise ValueError("weekday is required for weekly medicines")
        if self.frequency != "weekly" and self.weekday is not None:
            raise ValueError("weekday is only for weekly medicines")
        return self


class ItemCreate(ItemFields):
    confirmed_fields: list[ConfirmableField] = Field(default_factory=list, max_length=8)

    def required_confirmed_fields(self) -> set[str]:
        required = {"name", "strength", "frequency", "timing", "duration_days"}
        if required_time_count(self.frequency) > 0:
            required.add("times")
        if self.frequency == "every_n_hours":
            required.add("interval_hours")
        if self.frequency == "weekly":
            required.add("weekday")
        return required

    def all_fields_confirmed(self) -> bool:
        return self.required_confirmed_fields() <= set(self.confirmed_fields)


class PrescriptionCreate(BaseModel):
    profile_id: UUID
    document_id: UUID | None = None
    confirmed: bool = False
    items: list[ItemCreate] = Field(min_length=1, max_length=10)


class ItemUpdate(BaseModel):
    name: MedicineName | None = None
    strength: Strength | None = None
    frequency: Frequency | None = None
    times: list[TimeOfDay] | None = Field(default=None, max_length=3)
    interval_hours: int | None = None
    weekday: int | None = Field(default=None, ge=0, le=6)
    timing: Timing | None = None
    duration_days: int | None = Field(default=None, ge=1, le=365)
    quantity: int | None = Field(default=None, ge=1, le=10000)
    start_date: date | None = None
    active: bool | None = None


class ScheduleResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    times: list[str]
    start_date: date
    end_date: date | None
    active: bool


class ItemResponse(BaseModel):
    id: UUID
    name: str
    strength: str | None
    frequency: Frequency
    interval_hours: int | None
    weekday: int | None
    timing: Timing | None
    duration_days: int | None
    quantity: int | None = None
    refill_estimate_days: float | None = None
    confirmed_at: datetime | None
    schedule: ScheduleResponse | None


class PrescriptionResponse(BaseModel):
    id: UUID
    profile_id: UUID
    document_id: UUID | None
    source: Literal["manual", "ai"]
    verification_status: Literal["unverified", "verified"]
    review_requested_at: datetime | None = None
    is_sample: bool = False
    created_at: datetime
    items: list[ItemResponse]
    duplicate_alerts: list[DuplicateAlert] = Field(default_factory=list)


class DoseResponse(BaseModel):
    schedule_id: UUID
    item_id: UUID
    name: str
    strength: str | None
    due_at: datetime
    status: DoseState
    acted_at: datetime | None


class DoseLogIn(BaseModel):
    schedule_id: UUID
    due_at: datetime
    status: DoseStatus
    client_id: UUID
    acted_at: datetime | None = None


class DoseLogResult(BaseModel):
    client_id: UUID
    result: Literal["created", "duplicate", "rejected"]
    code: str | None = None


class DoseSyncRequest(BaseModel):
    logs: list[DoseLogIn] = Field(max_length=200)


class DoseSyncResponse(BaseModel):
    results: list[DoseLogResult]


class DoseLogRow(BaseModel):
    medicine: str
    due_at: datetime
    status: Literal["taken", "skipped"]
    acted_at: datetime | None

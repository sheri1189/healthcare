from datetime import date as DateValue
from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


class ProfessionalCreate(BaseModel):
    type: Literal["doctor", "dentist", "pharmacist", "student", "supervisor"]
    registration_no: str = Field(min_length=1, max_length=64)
    council: str = Field(min_length=1, max_length=120)


class ProfessionalResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    user_id: UUID
    type: str
    registration_no: str
    council: str
    status: str
    verified_by: UUID | None
    verified_at: datetime | None
    created_at: datetime


class ClinicCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    type: Literal["clinic", "dental", "hospital", "teaching"] = "clinic"
    city: str = Field(min_length=1, max_length=80)
    address: str = Field(default="", max_length=300)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    timings: dict[str, Any] = Field(default_factory=dict)
    phone: str | None = Field(default=None, max_length=32)
    is_teaching: bool = False


class ClinicUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    type: Literal["clinic", "dental", "hospital", "teaching"] | None = None
    city: str | None = Field(default=None, min_length=1, max_length=80)
    address: str | None = Field(default=None, max_length=300)
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)
    timings: dict[str, Any] | None = None
    phone: str | None = Field(default=None, max_length=32)
    is_teaching: bool | None = None


class PriceItemCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    category: str = Field(default="general", max_length=80)
    min_price: int = Field(ge=0)
    max_price: int = Field(ge=0)

    @model_validator(mode="after")
    def check_range(self) -> "PriceItemCreate":
        if self.max_price < self.min_price:
            raise ValueError("max_price must be at least min_price")
        return self


class PriceItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    category: str | None = Field(default=None, max_length=80)
    min_price: int | None = Field(default=None, ge=0)
    max_price: int | None = Field(default=None, ge=0)


class PriceItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    clinic_id: UUID
    name: str
    category: str
    min_price: int
    max_price: int
    updated_on: DateValue | None


class StaffCreate(BaseModel):
    user_id: UUID
    role: Literal["owner", "doctor", "dentist", "receptionist"] = "receptionist"


class StaffResponse(BaseModel):
    id: UUID
    clinic_id: UUID
    user_id: UUID
    role: str
    professional_id: UUID | None = None
    professional_type: str | None = None
    professional_status: str | None = None


class ClinicResponse(BaseModel):
    id: UUID
    owner_id: UUID
    name: str
    type: str
    city: str
    address: str
    lat: float | None
    lng: float | None
    timings: dict[str, Any]
    phone: str | None
    is_teaching: bool
    prices: list[PriceItemResponse] = Field(default_factory=list)
    staff: list[StaffResponse] = Field(default_factory=list)
    professionals: list[ProfessionalResponse] = Field(default_factory=list)


class AppointmentCreate(BaseModel):
    clinic_id: UUID
    profile_id: UUID
    professional_id: UUID | None = None
    starts_at: datetime
    reason: str | None = Field(default=None, max_length=300)


class AppointmentUpdate(BaseModel):
    status: Literal["confirmed", "cancelled", "completed", "no_show"]


class AppointmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    clinic_id: UUID
    profile_id: UUID
    professional_id: UUID | None
    starts_at: datetime
    status: str
    reason: str | None
    patient_name: str | None = None
    created_at: datetime


class QueueTokenCreate(BaseModel):
    clinic_id: UUID
    profile_id: UUID
    professional_id: UUID | None = None


class QueueTokenResponse(BaseModel):
    id: UUID
    clinic_id: UUID
    professional_id: UUID | None
    profile_id: UUID
    date: DateValue
    number: int
    status: str
    position: int
    estimated_wait_minutes: float | None
    called_at: datetime | None
    done_at: datetime | None
    created_at: datetime


class QueueTodayResponse(BaseModel):
    clinic_id: UUID
    date: DateValue
    current_number: int | None
    waiting_count: int
    tokens: list[dict[str, Any]]


class QueueNextRequest(BaseModel):
    clinic_id: UUID


class QueueNextResponse(BaseModel):
    clinic_id: UUID
    date: DateValue
    current_number: int | None
    waiting_count: int
    called_token_id: UUID | None


class QueueTokenUpdate(BaseModel):
    status: Literal["done", "skipped", "cancelled", "called"]


class VisitCreate(BaseModel):
    profile_id: UUID
    professional_id: UUID
    clinic_id: UUID | None = None
    date: DateValue
    type: Literal["consultation", "follow_up", "dental", "procedure", "other"] = "consultation"
    notes: str = Field(default="", max_length=5000)
    followup_on: DateValue | None = None


class VisitResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    profile_id: UUID
    professional_id: UUID
    clinic_id: UUID | None
    date: DateValue
    type: str
    notes: str
    followup_on: DateValue | None
    created_at: datetime


def valid_fdi(tooth: int) -> bool:
    quadrant, unit = divmod(tooth, 10)
    if quadrant in (1, 2, 3, 4):
        return 1 <= unit <= 8
    if quadrant in (5, 6, 7, 8):
        return 1 <= unit <= 5
    return False


class ToothRecordInput(BaseModel):
    tooth_fdi: int
    surface: Literal["whole", "mesial", "distal", "occlusal", "buccal", "lingual", "incisal"] = (
        "whole"
    )
    condition: Literal[
        "healthy", "caries", "filled", "crown", "missing", "root_canal", "implant", "other"
    ]
    procedure: str | None = Field(default=None, max_length=160)
    status: Literal["recorded", "planned", "treated"] = "recorded"
    document_id: UUID | None = None

    @model_validator(mode="after")
    def check_fdi(self) -> "ToothRecordInput":
        if not valid_fdi(self.tooth_fdi):
            raise ValueError("tooth_fdi must be a valid FDI tooth number")
        return self


class ToothRecordResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    profile_id: UUID
    professional_id: UUID | None
    tooth_fdi: int
    surface: str
    condition: str
    procedure: str | None
    status: str
    recorded_on: DateValue | None
    document_id: UUID | None = None


class DentalChartUpdate(BaseModel):
    records: list[ToothRecordInput] = Field(max_length=200)


class DentalChartResponse(BaseModel):
    profile_id: UUID
    records: list[ToothRecordResponse]


class SittingInput(BaseModel):
    sequence: int = Field(ge=1)
    scheduled_at: datetime | None = None
    procedure: str = Field(default="", max_length=200)
    teeth: list[int] = Field(default_factory=list, max_length=32)
    status: Literal["scheduled", "done", "cancelled", "missed"] = "scheduled"

    @model_validator(mode="after")
    def check_teeth(self) -> "SittingInput":
        if any(not valid_fdi(tooth) for tooth in self.teeth):
            raise ValueError("teeth must be valid FDI tooth numbers")
        return self


class SittingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    plan_id: UUID
    sequence: int
    scheduled_at: datetime | None
    procedure: str
    teeth: list[int]
    status: str


class PlanCreate(BaseModel):
    profile_id: UUID
    title: str = Field(min_length=1, max_length=200)
    estimate: int | None = Field(default=None, ge=0)
    status: Literal["active", "completed", "cancelled"] = "active"
    document_id: UUID | None = None
    sittings: list[SittingInput] = Field(default_factory=list, max_length=50)


class PlanUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    estimate: int | None = Field(default=None, ge=0)
    status: Literal["active", "completed", "cancelled"] | None = None
    document_id: UUID | None = None


class PlanResponse(BaseModel):
    id: UUID
    profile_id: UUID
    professional_id: UUID
    title: str
    estimate: int | None
    status: str
    document_id: UUID | None = None
    sittings: list[SittingResponse] = Field(default_factory=list)
    created_at: datetime


class SittingUpdate(BaseModel):
    status: Literal["scheduled", "done", "cancelled", "missed"] | None = None
    scheduled_at: datetime | None = None
    procedure: str | None = Field(default=None, max_length=200)


class RecallResponse(BaseModel):
    plan_id: UUID
    sitting_id: UUID
    profile_id: UUID
    title: str
    sequence: int
    scheduled_at: datetime
    procedure: str
    teeth: list[int]
    status: str


class ClinicianAlertResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    professional_id: UUID
    profile_id: UUID
    followup_id: UUID | None
    clinic_id: UUID | None
    status: str
    created_at: datetime
    read_at: datetime | None


class ClinicAnalytics(BaseModel):
    clinic_id: UUID
    days: int
    waiting_count: int
    avg_wait_minutes: float | None
    seen_today: int
    no_shows: int
    followups_due: int
    patients_per_day: list[dict[str, Any]]
    visit_types: list[dict[str, Any]]
    peak_hours: list[dict[str, Any]]
    followup_outcomes: list[dict[str, Any]]

from datetime import date as DateValue
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.common import HttpUrl, PastDate

BloodGroup = Literal["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]


class DonorUpsert(BaseModel):
    blood_group: BloodGroup
    city: str = Field(min_length=1, max_length=80)
    last_donated_on: PastDate | None = None
    available: bool = True


class DonorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    user_id: UUID
    blood_group: str
    city: str
    last_donated_on: DateValue | None
    available: bool


class BloodRequestCreate(BaseModel):
    donor_id: UUID
    blood_group: BloodGroup
    city: str = Field(min_length=1, max_length=80)
    hospital: str = Field(min_length=1, max_length=200)


class BloodRequestUpdate(BaseModel):
    status: Literal["accepted", "declined", "fulfilled", "cancelled"]


class BloodRequestResponse(BaseModel):
    id: UUID
    requester_id: UUID
    donor_id: UUID | None
    blood_group: str
    city: str
    hospital: str
    status: str
    donor_phone: str | None = None
    created_at: datetime


class DonorBlockResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    blocker_id: UUID
    blocked_id: UUID


class DonorReportCreate(BaseModel):
    reason: str = Field(min_length=1, max_length=2000)


class DonorReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    reporter_id: UUID
    reported_id: UUID
    reason: str
    status: str


class AidProgramCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    city: str = Field(min_length=1, max_length=80)
    eligibility: str = Field(min_length=1, max_length=5000)
    documents: str = Field(min_length=1, max_length=5000)
    contact: str = Field(min_length=1, max_length=200)
    source_url: HttpUrl
    verified_on: PastDate


class AidProgramUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    city: str | None = Field(default=None, min_length=1, max_length=80)
    eligibility: str | None = Field(default=None, min_length=1, max_length=5000)
    documents: str | None = Field(default=None, min_length=1, max_length=5000)
    contact: str | None = Field(default=None, min_length=1, max_length=200)
    source_url: HttpUrl | None = None
    verified_on: PastDate | None = None


class AidProgramResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    name: str
    city: str
    eligibility: str
    documents: str
    contact: str
    source_url: str
    verified_on: DateValue
    created_at: datetime


class AdminOverview(BaseModel):
    users: int
    professionals_pending: int
    clinics: int
    prescriptions_unverified_review_requested: int
    drug_alerts: int
    alert_reports_open: int
    donors_available: int
    aid_programs: int


class DonorReportUpdate(BaseModel):
    status: Literal["open", "reviewing", "resolved", "dismissed"]


def _reject_sample_source(value: str) -> str:
    cleaned = value.strip()
    if not cleaned or cleaned.lower() == "sample":
        raise ValueError("source is required and must not be sample")
    return cleaned


class AdminMedicineCreate(BaseModel):
    brand_name: str = Field(min_length=1, max_length=120)
    salt: str = Field(min_length=1, max_length=120)
    strength: str | None = Field(default=None, max_length=40)
    form: str | None = Field(default=None, max_length=40)
    source: str = Field(min_length=1, max_length=255)
    verified_on: PastDate

    _source = field_validator("source")(_reject_sample_source)


class AdminMedicineUpdate(BaseModel):
    brand_name: str | None = Field(default=None, min_length=1, max_length=120)
    salt: str | None = Field(default=None, min_length=1, max_length=120)
    strength: str | None = Field(default=None, max_length=40)
    form: str | None = Field(default=None, max_length=40)
    source: str | None = Field(default=None, min_length=1, max_length=255)
    verified_on: PastDate | None = None

    _source = field_validator("source")(
        lambda value: _reject_sample_source(value) if value is not None else value
    )


class AdminMedicineResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    brand_name: str
    brand_key: str
    salt: str
    strength: str | None
    form: str | None
    source: str
    source_name: str | None
    verified_on: DateValue | None
    created_at: datetime

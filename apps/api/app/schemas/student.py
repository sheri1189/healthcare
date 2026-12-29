import re
from datetime import date as DateValue
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

IDENTITY_HINT = re.compile(r"(@|\+?\d[\d\s-]{8,}\d|\b\d{5}-\d{7}-\d\b)")


class CollegeCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    city: str = Field(min_length=2, max_length=100)
    verified: bool = False


class CollegeUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    city: str | None = Field(default=None, min_length=2, max_length=100)
    verified: bool | None = None


class CollegeResponse(BaseModel):
    id: UUID
    name: str
    city: str
    verified: bool


class QuotaCreate(BaseModel):
    college_id: UUID
    year: int = Field(ge=1, le=6)
    department: str = Field(min_length=2, max_length=100)
    procedure: str = Field(min_length=2, max_length=200)
    required_count: int = Field(gt=0, le=1000)


class QuotaUpdate(BaseModel):
    year: int | None = Field(default=None, ge=1, le=6)
    department: str | None = Field(default=None, min_length=2, max_length=100)
    procedure: str | None = Field(default=None, min_length=2, max_length=200)
    required_count: int | None = Field(default=None, gt=0, le=1000)


class QuotaResponse(BaseModel):
    id: UUID
    college_id: UUID
    year: int
    department: str
    procedure: str
    required_count: int


class StudentMeUpdate(BaseModel):
    college_id: UUID
    year: int = Field(ge=1, le=6)


class StudentMeResponse(BaseModel):
    user_id: UUID
    college_id: UUID
    college_name: str
    college_verified: bool
    year: int


class SupervisorCollegeCreate(BaseModel):
    college_id: UUID


class CaseCreate(BaseModel):
    requirement_id: UUID
    anonymized_ref: str = Field(min_length=3, max_length=64)
    date: DateValue
    status: Literal["draft", "submitted"] = "draft"
    supervisor_id: UUID | None = None
    remarks: str | None = Field(default=None, max_length=1000)

    @field_validator("anonymized_ref")
    @classmethod
    def no_identity(cls, value: str) -> str:
        if IDENTITY_HINT.search(value):
            raise ValueError("anonymized_ref must not contain contact or identity numbers")
        return value.strip()


class CaseUpdate(BaseModel):
    requirement_id: UUID | None = None
    anonymized_ref: str | None = Field(default=None, min_length=3, max_length=64)
    date: DateValue | None = None
    supervisor_id: UUID | None = None
    remarks: str | None = Field(default=None, max_length=1000)

    @field_validator("anonymized_ref")
    @classmethod
    def no_identity(cls, value: str | None) -> str | None:
        if value is not None and IDENTITY_HINT.search(value):
            raise ValueError("anonymized_ref must not contain contact or identity numbers")
        return value.strip() if value else value


class CaseResponse(BaseModel):
    id: UUID
    student_id: UUID
    requirement_id: UUID
    department: str
    procedure: str
    anonymized_ref: str
    date: DateValue
    status: str
    supervisor_id: UUID | None
    remarks: str | None
    created_at: datetime


class ReviewBody(BaseModel):
    remarks: str | None = Field(default=None, max_length=1000)


class QuotaRing(BaseModel):
    requirement_id: UUID
    department: str
    procedure: str
    required_count: int
    approved_count: int
    pending_count: int
    remaining_count: int


class QuotaSummary(BaseModel):
    rings: list[QuotaRing]
    pending_approvals: int
    upcoming_cases: list[CaseResponse]
    cases_per_week: list[dict[str, int | str]]


class MatchCreate(BaseModel):
    profile_id: UUID
    procedure: str = Field(min_length=2, max_length=200)
    college_id: UUID
    clinic_id: UUID | None = None
    city: str = Field(min_length=2, max_length=100)


class MatchAccept(BaseModel):
    supervisor_id: UUID


class MatchResponse(BaseModel):
    id: UUID
    procedure: str
    city: str
    college_id: UUID
    college_name: str
    clinic_id: UUID | None
    status: str
    student_id: UUID | None
    supervisor_id: UUID | None
    profile_id: UUID | None = None
    profile_name: str | None = None
    created_at: datetime


class SupervisorResponse(BaseModel):
    id: UUID
    name: str
    registration_no: str
    college_id: UUID

import uuid
from datetime import date as DateValue
from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, SoftDeleteMixin, TimestampMixin

CASE_STATUSES = ("draft", "submitted", "approved", "rejected")
MATCH_STATUSES = ("open", "matched", "confirmed", "cancelled", "completed")


def _in_list(column: str, values: tuple[str, ...]) -> str:
    return f"{column} in ({', '.join(repr(v) for v in values)})"


class College(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "colleges"
    __table_args__ = (Index("ix_colleges_verified", "verified"),)
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False)
    verified: Mapped[bool] = mapped_column(Boolean, server_default="false", nullable=False)


class QuotaRequirement(Base, TimestampMixin):
    __tablename__ = "quota_requirements"
    __table_args__ = (
        UniqueConstraint(
            "college_id", "year", "department", "procedure", name="uq_quota_requirements_scope"
        ),
        CheckConstraint("year between 1 and 6", name="quota_requirements_year_check"),
        CheckConstraint("required_count > 0", name="quota_requirements_count_check"),
        Index("ix_quota_requirements_college", "college_id", "year"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    college_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False
    )
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    department: Mapped[str] = mapped_column(String(100), nullable=False)
    procedure: Mapped[str] = mapped_column(String(200), nullable=False)
    required_count: Mapped[int] = mapped_column(Integer, nullable=False)


class StudentProfile(Base, TimestampMixin):
    __tablename__ = "student_profiles"
    __table_args__ = (
        UniqueConstraint("user_id", name="uq_student_profiles_user_id"),
        CheckConstraint("year between 1 and 6", name="student_profiles_year_check"),
        Index("ix_student_profiles_college", "college_id"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    college_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False
    )
    year: Mapped[int] = mapped_column(Integer, nullable=False)


class SupervisorCollege(Base, TimestampMixin):
    __tablename__ = "supervisor_colleges"
    __table_args__ = (
        UniqueConstraint("user_id", "college_id", name="uq_supervisor_colleges_pair"),
        Index("ix_supervisor_colleges_college", "college_id"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    college_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False
    )


class StudentCase(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "student_cases"
    __table_args__ = (
        CheckConstraint(_in_list("status", CASE_STATUSES), name="student_cases_status_check"),
        Index("ix_student_cases_student", "student_id", "status"),
        Index("ix_student_cases_supervisor", "supervisor_id", "status"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    student_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    requirement_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("quota_requirements.id", ondelete="CASCADE"), nullable=False
    )
    anonymized_ref: Mapped[str] = mapped_column(String(64), nullable=False)
    date: Mapped[DateValue] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(16), server_default="draft", nullable=False)
    supervisor_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    remarks: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class MatchRequest(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "match_requests"
    __table_args__ = (
        CheckConstraint(_in_list("status", MATCH_STATUSES), name="match_requests_status_check"),
        Index("ix_match_requests_status_college", "status", "college_id"),
        Index("ix_match_requests_patient", "patient_user_id", "status"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    patient_user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    college_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False
    )
    clinic_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("clinics.id", ondelete="SET NULL"), nullable=True
    )
    procedure: Mapped[str] = mapped_column(String(200), nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[str] = mapped_column(String(16), server_default="open", nullable=False)
    student_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    supervisor_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

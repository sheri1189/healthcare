import uuid
from datetime import date as DateValue
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, JsonType, SoftDeleteMixin, TimestampMixin

PROFESSIONAL_TYPES = ("doctor", "dentist", "pharmacist", "student", "supervisor")
PROFESSIONAL_STATUSES = ("pending", "verified", "rejected")
CLINIC_TYPES = ("clinic", "dental", "hospital", "teaching")
STAFF_ROLES = ("owner", "doctor", "dentist", "receptionist")
APPOINTMENT_STATUSES = ("booked", "confirmed", "cancelled", "completed", "no_show")
QUEUE_STATUSES = ("waiting", "called", "done", "skipped", "cancelled")
VISIT_TYPES = ("consultation", "follow_up", "dental", "procedure", "other")
TOOTH_SURFACES = ("whole", "mesial", "distal", "occlusal", "buccal", "lingual", "incisal")
TOOTH_CONDITIONS = (
    "healthy",
    "caries",
    "filled",
    "crown",
    "missing",
    "root_canal",
    "implant",
    "other",
)
TOOTH_STATUSES = ("recorded", "planned", "treated")
PLAN_STATUSES = ("active", "completed", "cancelled")
SITTING_STATUSES = ("scheduled", "done", "cancelled", "missed")
CLINICIAN_ALERT_STATUSES = ("unread", "read")


def _in_list(column: str, values: tuple[str, ...]) -> str:
    return f"{column} in ({', '.join(repr(v) for v in values)})"


class Professional(Base, TimestampMixin):
    __tablename__ = "professionals"
    __table_args__ = (
        CheckConstraint(_in_list("type", PROFESSIONAL_TYPES), name="professionals_type_check"),
        CheckConstraint(
            _in_list("status", PROFESSIONAL_STATUSES), name="professionals_status_check"
        ),
        UniqueConstraint("user_id", name="uq_professionals_user_id"),
        Index("ix_professionals_status", "status"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    type: Mapped[str] = mapped_column(String(16), nullable=False)
    registration_no: Mapped[str] = mapped_column(String(64), nullable=False)
    council: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(String(16), server_default="pending", nullable=False)
    verified_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Clinic(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "clinics"
    __table_args__ = (
        CheckConstraint(_in_list("type", CLINIC_TYPES), name="clinics_type_check"),
        Index("ix_clinics_owner_id", "owner_id"),
        Index("ix_clinics_city", "city"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    type: Mapped[str] = mapped_column(String(16), server_default="clinic", nullable=False)
    city: Mapped[str] = mapped_column(String(80), nullable=False)
    address: Mapped[str] = mapped_column(String(300), default="", nullable=False)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    timings: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict, nullable=False)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    is_teaching: Mapped[bool] = mapped_column(Boolean, server_default="false", nullable=False)


class ClinicStaff(Base, TimestampMixin):
    __tablename__ = "clinic_staff"
    __table_args__ = (
        CheckConstraint(_in_list("role", STAFF_ROLES), name="clinic_staff_role_check"),
        UniqueConstraint("clinic_id", "user_id", name="uq_clinic_staff_clinic_user"),
        Index("ix_clinic_staff_user_id", "user_id"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    clinic_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("clinics.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    role: Mapped[str] = mapped_column(String(16), nullable=False)


class PriceItem(Base, TimestampMixin):
    __tablename__ = "price_items"
    __table_args__ = (
        CheckConstraint("min_price >= 0", name="price_items_min_check"),
        CheckConstraint("max_price >= min_price", name="price_items_max_check"),
        Index("ix_price_items_clinic_id", "clinic_id"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    clinic_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("clinics.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    category: Mapped[str] = mapped_column(String(80), default="general", nullable=False)
    min_price: Mapped[int] = mapped_column(Integer, nullable=False)
    max_price: Mapped[int] = mapped_column(Integer, nullable=False)
    updated_on: Mapped[DateValue | None] = mapped_column(Date, nullable=True)


class Appointment(Base, TimestampMixin):
    __tablename__ = "appointments"
    __table_args__ = (
        CheckConstraint(_in_list("status", APPOINTMENT_STATUSES), name="appointments_status_check"),
        Index("ix_appointments_clinic_starts", "clinic_id", "starts_at"),
        Index("ix_appointments_profile_id", "profile_id"),
        Index("ix_appointments_professional_id", "professional_id"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    clinic_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("clinics.id", ondelete="CASCADE"), nullable=False
    )
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    professional_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("professionals.id", ondelete="SET NULL"), nullable=True
    )
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(String(16), server_default="booked", nullable=False)
    reason: Mapped[str | None] = mapped_column(String(300), nullable=True)


class QueueToken(Base, TimestampMixin):
    __tablename__ = "queue_tokens"
    __table_args__ = (
        CheckConstraint(_in_list("status", QUEUE_STATUSES), name="queue_tokens_status_check"),
        UniqueConstraint("clinic_id", "date", "number", name="uq_queue_tokens_clinic_date_number"),
        Index("ix_queue_tokens_clinic_date_status", "clinic_id", "date", "status"),
        Index("ix_queue_tokens_profile_id", "profile_id"),
        Index(
            "uq_queue_tokens_one_active",
            "clinic_id",
            "profile_id",
            "date",
            unique=True,
            postgresql_where=text("status in ('waiting', 'called')"),
            sqlite_where=text("status in ('waiting', 'called')"),
        ),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    clinic_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("clinics.id", ondelete="CASCADE"), nullable=False
    )
    professional_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("professionals.id", ondelete="SET NULL"), nullable=True
    )
    date: Mapped[DateValue] = mapped_column(Date, nullable=False)
    number: Mapped[int] = mapped_column(Integer, nullable=False)
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    status: Mapped[str] = mapped_column(String(16), server_default="waiting", nullable=False)
    called_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    done_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Visit(Base, TimestampMixin):
    __tablename__ = "visits"
    __table_args__ = (
        CheckConstraint(_in_list("type", VISIT_TYPES), name="visits_type_check"),
        Index("ix_visits_profile_id", "profile_id"),
        Index("ix_visits_professional_id", "professional_id"),
        Index("ix_visits_clinic_id", "clinic_id"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    professional_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("professionals.id", ondelete="CASCADE"), nullable=False
    )
    clinic_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("clinics.id", ondelete="SET NULL"), nullable=True
    )
    date: Mapped[DateValue] = mapped_column(Date, nullable=False)
    type: Mapped[str] = mapped_column(String(16), server_default="consultation", nullable=False)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)
    followup_on: Mapped[DateValue | None] = mapped_column(Date, nullable=True)


class ToothRecord(Base, TimestampMixin):
    __tablename__ = "tooth_records"
    __table_args__ = (
        CheckConstraint(_in_list("surface", TOOTH_SURFACES), name="tooth_records_surface_check"),
        CheckConstraint(
            _in_list("condition", TOOTH_CONDITIONS), name="tooth_records_condition_check"
        ),
        CheckConstraint(_in_list("status", TOOTH_STATUSES), name="tooth_records_status_check"),
        UniqueConstraint(
            "profile_id", "tooth_fdi", "surface", name="uq_tooth_records_profile_tooth_surface"
        ),
        Index("ix_tooth_records_profile_id", "profile_id"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    professional_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("professionals.id", ondelete="SET NULL"), nullable=True
    )
    tooth_fdi: Mapped[int] = mapped_column(Integer, nullable=False)
    surface: Mapped[str] = mapped_column(String(16), server_default="whole", nullable=False)
    condition: Mapped[str] = mapped_column(String(24), nullable=False)
    procedure: Mapped[str | None] = mapped_column(String(160), nullable=True)
    status: Mapped[str] = mapped_column(String(16), server_default="recorded", nullable=False)
    recorded_on: Mapped[DateValue | None] = mapped_column(Date, nullable=True)
    document_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("documents.id", ondelete="SET NULL"), nullable=True
    )


class TreatmentPlan(Base, TimestampMixin):
    __tablename__ = "treatment_plans"
    __table_args__ = (
        CheckConstraint(_in_list("status", PLAN_STATUSES), name="treatment_plans_status_check"),
        CheckConstraint("estimate is null or estimate >= 0", name="treatment_plans_estimate_check"),
        Index("ix_treatment_plans_profile_id", "profile_id"),
        Index("ix_treatment_plans_professional_id", "professional_id"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    professional_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("professionals.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    estimate: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(16), server_default="active", nullable=False)
    document_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("documents.id", ondelete="SET NULL"), nullable=True
    )


class PlanSitting(Base, TimestampMixin):
    __tablename__ = "plan_sittings"
    __table_args__ = (
        CheckConstraint(_in_list("status", SITTING_STATUSES), name="plan_sittings_status_check"),
        Index("ix_plan_sittings_plan_id", "plan_id"),
        Index("ix_plan_sittings_scheduled_at", "scheduled_at"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    plan_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("treatment_plans.id", ondelete="CASCADE"), nullable=False
    )
    sequence: Mapped[int] = mapped_column(Integer, nullable=False)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    procedure: Mapped[str] = mapped_column(String(200), default="", nullable=False)
    teeth: Mapped[list[int]] = mapped_column(JsonType, default=list, nullable=False)
    status: Mapped[str] = mapped_column(String(16), server_default="scheduled", nullable=False)
    recall_reminded_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class ClinicianAlert(Base, TimestampMixin):
    __tablename__ = "clinician_alerts"
    __table_args__ = (
        CheckConstraint(
            _in_list("status", CLINICIAN_ALERT_STATUSES), name="clinician_alerts_status_check"
        ),
        Index("ix_clinician_alerts_professional_id", "professional_id"),
        Index("ix_clinician_alerts_profile_id", "profile_id"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    professional_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("professionals.id", ondelete="CASCADE"), nullable=False
    )
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    followup_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("followups.id", ondelete="SET NULL"), nullable=True
    )
    clinic_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("clinics.id", ondelete="SET NULL"), nullable=True
    )
    status: Mapped[str] = mapped_column(String(16), server_default="unread", nullable=False)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

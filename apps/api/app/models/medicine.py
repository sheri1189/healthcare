import uuid
from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, JsonType, SoftDeleteMixin, TimestampMixin

FREQUENCIES = (
    "once_daily",
    "twice_daily",
    "thrice_daily",
    "every_n_hours",
    "weekly",
    "as_needed",
)
TIMINGS = ("before_food", "after_food", "with_food", "any")
SOURCES = ("manual", "ai")
VERIFICATION_STATUSES = ("unverified", "verified")
DOSE_STATUSES = ("taken", "skipped")


def _in_list(column: str, values: tuple[str, ...]) -> str:
    return f"{column} in ({', '.join(repr(v) for v in values)})"


class Prescription(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "prescriptions"
    __table_args__ = (
        CheckConstraint(_in_list("source", SOURCES), name="prescriptions_source_check"),
        CheckConstraint(
            _in_list("verification_status", VERIFICATION_STATUSES),
            name="prescriptions_verification_check",
        ),
        Index("ix_prescriptions_profile_id", "profile_id"),
        Index("ix_prescriptions_document_id", "document_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    document_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("documents.id", ondelete="SET NULL"), nullable=True
    )
    visit_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("visits.id", ondelete="SET NULL"), nullable=True
    )
    source: Mapped[str] = mapped_column(String(16), server_default="manual", nullable=False)
    verification_status: Mapped[str] = mapped_column(
        String(16), server_default="unverified", nullable=False
    )
    review_requested_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    claimed_by: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    claimed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class PrescriptionItem(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "prescription_items"
    __table_args__ = (
        CheckConstraint(_in_list("frequency", FREQUENCIES), name="items_frequency_check"),
        CheckConstraint(
            "timing is null or " + _in_list("timing", TIMINGS), name="items_timing_check"
        ),
        CheckConstraint(
            "duration_days is null or (duration_days between 1 and 365)",
            name="items_duration_check",
        ),
        CheckConstraint(
            "interval_hours is null or interval_hours in (1, 2, 3, 4, 6, 8, 12)",
            name="items_interval_check",
        ),
        CheckConstraint("weekday is null or (weekday between 0 and 6)", name="items_weekday_check"),
        CheckConstraint("quantity is null or quantity > 0", name="items_quantity_check"),
        Index("ix_prescription_items_prescription_id", "prescription_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    prescription_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("prescriptions.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    strength: Mapped[str | None] = mapped_column(String(40), nullable=True)
    frequency: Mapped[str] = mapped_column(String(16), nullable=False)
    interval_hours: Mapped[int | None] = mapped_column(Integer, nullable=True)
    weekday: Mapped[int | None] = mapped_column(Integer, nullable=True)
    timing: Mapped[str | None] = mapped_column(String(16), nullable=True)
    duration_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    quantity: Mapped[int | None] = mapped_column(Integer, nullable=True)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class DoseSchedule(Base, TimestampMixin):
    __tablename__ = "dose_schedules"
    __table_args__ = (Index("ix_dose_schedules_item_id", "item_id"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    item_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("prescription_items.id", ondelete="CASCADE"), nullable=False
    )
    times: Mapped[list[str]] = mapped_column(JsonType, default=list, nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, server_default="true", nullable=False)


class DoseLog(Base, TimestampMixin):
    __tablename__ = "dose_logs"
    __table_args__ = (
        CheckConstraint(_in_list("status", DOSE_STATUSES), name="dose_logs_status_check"),
        UniqueConstraint("client_id", name="uq_dose_logs_client_id"),
        UniqueConstraint("schedule_id", "due_at", name="uq_dose_logs_schedule_due"),
        Index("ix_dose_logs_schedule_id", "schedule_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    schedule_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("dose_schedules.id", ondelete="CASCADE"), nullable=False
    )
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False)
    acted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    client_id: Mapped[uuid.UUID] = mapped_column(nullable=False)

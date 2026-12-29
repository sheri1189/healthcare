import uuid
from datetime import date as DateValue
from datetime import datetime
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, JsonType, SoftDeleteMixin, TimestampMixin

REVIEW_DECISIONS = ("approve", "correct", "unreadable")
REPORT_STATUSES = ("open", "reviewing", "resolved", "dismissed")
BLOOD_GROUPS = ("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-")
BLOOD_REQUEST_STATUSES = ("pending", "accepted", "declined", "fulfilled", "cancelled")


def _in_list(column: str, values: tuple[str, ...]) -> str:
    return f"{column} in ({', '.join(repr(v) for v in values)})"


class PharmacistReview(Base, TimestampMixin):
    __tablename__ = "pharmacist_reviews"
    __table_args__ = (
        CheckConstraint(
            _in_list("decision", REVIEW_DECISIONS), name="pharmacist_reviews_decision_check"
        ),
        Index("ix_pharmacist_reviews_pharmacist", "pharmacist_id", "created_at"),
        Index("ix_pharmacist_reviews_prescription", "prescription_id"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    prescription_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("prescriptions.id", ondelete="CASCADE"), nullable=False
    )
    pharmacist_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    decision: Mapped[str] = mapped_column(String(16), nullable=False)
    changes_json: Mapped[Any] = mapped_column(JsonType, default=list, nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    reviewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class DrugAlert(Base, TimestampMixin):
    __tablename__ = "drug_alerts"
    __table_args__ = (
        UniqueConstraint("product", "batch", name="uq_drug_alerts_product_batch"),
        Index("ix_drug_alerts_product_batch", "product", "batch"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    product: Mapped[str] = mapped_column(String(200), nullable=False)
    batch: Mapped[str] = mapped_column(String(100), nullable=False)
    manufacturer: Mapped[str | None] = mapped_column(String(200), nullable=True)
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    source_url: Mapped[str] = mapped_column(String(500), nullable=False)
    alert_date: Mapped[DateValue] = mapped_column(Date, nullable=False)


class AlertReport(Base, TimestampMixin):
    __tablename__ = "alert_reports"
    __table_args__ = (
        CheckConstraint(_in_list("status", REPORT_STATUSES), name="alert_reports_status_check"),
        Index("ix_alert_reports_status", "status", "created_at"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    product: Mapped[str] = mapped_column(String(200), nullable=False)
    batch: Mapped[str] = mapped_column(String(100), nullable=False)
    city: Mapped[str] = mapped_column(String(80), nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    photo_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(String(16), server_default="open", nullable=False)


class Donor(Base, TimestampMixin):
    __tablename__ = "donors"
    __table_args__ = (
        CheckConstraint(_in_list("blood_group", BLOOD_GROUPS), name="donors_blood_group_check"),
        UniqueConstraint("user_id", name="uq_donors_user_id"),
        Index("ix_donors_blood_city", "blood_group", "city"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    blood_group: Mapped[str] = mapped_column(String(4), nullable=False)
    city: Mapped[str] = mapped_column(String(80), nullable=False)
    last_donated_on: Mapped[DateValue | None] = mapped_column(Date, nullable=True)
    available: Mapped[bool] = mapped_column(Boolean, server_default=text("true"), nullable=False)


class BloodRequest(Base, TimestampMixin):
    __tablename__ = "blood_requests"
    __table_args__ = (
        CheckConstraint(
            _in_list("blood_group", BLOOD_GROUPS), name="blood_requests_blood_group_check"
        ),
        CheckConstraint(
            _in_list("status", BLOOD_REQUEST_STATUSES), name="blood_requests_status_check"
        ),
        Index("ix_blood_requests_donor", "donor_id", "status"),
        Index("ix_blood_requests_requester", "requester_id", "created_at"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    requester_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    donor_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    blood_group: Mapped[str] = mapped_column(String(4), nullable=False)
    city: Mapped[str] = mapped_column(String(80), nullable=False)
    hospital: Mapped[str] = mapped_column(String(200), nullable=False)
    status: Mapped[str] = mapped_column(String(16), server_default="pending", nullable=False)


class DonorBlock(Base, TimestampMixin):
    __tablename__ = "donor_blocks"
    __table_args__ = (UniqueConstraint("blocker_id", "blocked_id", name="uq_donor_blocks_pair"),)
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    blocker_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    blocked_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )


class DonorReport(Base, TimestampMixin):
    __tablename__ = "donor_reports"
    __table_args__ = (
        CheckConstraint(_in_list("status", REPORT_STATUSES), name="donor_reports_status_check"),
        Index("ix_donor_reports_status", "status", "created_at"),
    )
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    reporter_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    reported_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(16), server_default="open", nullable=False)


class AidProgram(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "aid_programs"
    __table_args__ = (Index("ix_aid_programs_city", "city"),)
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    city: Mapped[str] = mapped_column(String(80), nullable=False)
    eligibility: Mapped[str] = mapped_column(Text, nullable=False)
    documents: Mapped[str] = mapped_column(Text, nullable=False)
    contact: Mapped[str] = mapped_column(String(200), nullable=False)
    source_url: Mapped[str] = mapped_column(String(500), nullable=False)
    verified_on: Mapped[DateValue] = mapped_column(Date, nullable=False)

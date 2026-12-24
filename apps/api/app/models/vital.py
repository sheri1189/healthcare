import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, Float, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, SoftDeleteMixin, TimestampMixin

VITAL_TYPES = ("blood_pressure", "sugar", "weight")
VITAL_UNITS = {"blood_pressure": "mmHg", "sugar": "mg/dL", "weight": "kg"}


class Vital(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "vitals"
    __table_args__ = (
        CheckConstraint(
            f"type in ({', '.join(repr(v) for v in VITAL_TYPES)})", name="vitals_type_check"
        ),
        CheckConstraint("value_1 > 0", name="vitals_value_check"),
        Index("ix_vitals_profile_measured", "profile_id", "measured_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    type: Mapped[str] = mapped_column(String(24), nullable=False)
    value_1: Mapped[float] = mapped_column(Float, nullable=False)
    value_2: Mapped[float | None] = mapped_column(Float, nullable=True)
    unit: Mapped[str] = mapped_column(String(16), nullable=False)
    measured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

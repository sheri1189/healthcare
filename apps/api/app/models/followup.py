import uuid
from datetime import date, datetime

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin

FOLLOWUP_DAYS = (3, 7, 14)
FOLLOWUP_ANSWERS = ("better", "same", "worse")


class Followup(Base, TimestampMixin):
    __tablename__ = "followups"
    __table_args__ = (
        CheckConstraint("day_number in (3, 7, 14)", name="followups_day_check"),
        CheckConstraint(
            "answer is null or answer in ('better', 'same', 'worse')", name="followups_answer_check"
        ),
        Index("ix_followups_profile_due", "profile_id", "due_on"),
        Index("ix_followups_prescription", "prescription_id", "day_number", unique=True),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    prescription_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("prescriptions.id", ondelete="CASCADE"), nullable=False
    )
    day_number: Mapped[int] = mapped_column(Integer, nullable=False)
    due_on: Mapped[date] = mapped_column(Date, nullable=False)
    answer: Mapped[str | None] = mapped_column(String(8), nullable=True)
    answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

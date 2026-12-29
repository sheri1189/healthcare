import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin

CONSENT_TYPES = (
    "terms",
    "privacy",
    "upload_documents",
    "share_record",
    "caregiver_alerts",
    "ai_extraction",
    "clinician_alerts",
    "student_matching",
)


class Consent(Base, TimestampMixin):
    __tablename__ = "consents"
    __table_args__ = (
        CheckConstraint(
            f"type in ({', '.join(repr(v) for v in CONSENT_TYPES)})",
            name="consents_type_check",
        ),
        Index("ix_consents_user_id", "user_id"),
        Index("ix_consents_profile_id", "profile_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    profile_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=True
    )
    type: Mapped[str] = mapped_column(String(32), nullable=False)
    version: Mapped[str] = mapped_column(String(16), nullable=False)
    granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

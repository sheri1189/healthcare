import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin

ACCESS_SCOPES = ("view", "manage")
ALERT_KINDS = ("missed", "not_synced")


class ProfileAccess(Base, TimestampMixin):
    __tablename__ = "profile_access"
    __table_args__ = (
        CheckConstraint("scope in ('view', 'manage')", name="profile_access_scope_check"),
        Index("ix_profile_access_profile", "profile_id"),
        Index("ix_profile_access_grantee", "grantee_user_id"),
        Index("ix_profile_access_invite", "invite_hash", unique=True),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    grantee_user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=True
    )
    scope: Mapped[str] = mapped_column(String(8), default="view", nullable=False)
    invite_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    invite_expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class CaregiverAlert(Base, TimestampMixin):
    __tablename__ = "caregiver_alerts"
    __table_args__ = (
        CheckConstraint("kind in ('missed', 'not_synced')", name="caregiver_alerts_kind_check"),
        Index("ix_caregiver_alerts_grantee", "grantee_user_id", "created_at"),
        Index(
            "ix_caregiver_alerts_unique",
            "grantee_user_id",
            "schedule_id",
            "due_at",
            unique=True,
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    profile_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("profiles.id", ondelete="CASCADE"), nullable=False
    )
    grantee_user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    schedule_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("dose_schedules.id", ondelete="CASCADE"), nullable=False
    )
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

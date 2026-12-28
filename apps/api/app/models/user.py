import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, SoftDeleteMixin, TimestampMixin

ROLES = (
    "patient",
    "caregiver",
    "doctor",
    "dentist",
    "student",
    "supervisor",
    "pharmacist",
    "admin",
)
LANGUAGES = ("en", "de", "ar", "fr", "es", "tr")
THEMES = ("system", "light", "dark")
STATUSES = ("active", "pending", "suspended")


def _in_list(column: str, values: tuple[str, ...]) -> str:
    return f"{column} in ({', '.join(repr(v) for v in values)})"


class User(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(_in_list("role", ROLES), name="users_role_check"),
        CheckConstraint(_in_list("language", LANGUAGES), name="users_language_check"),
        CheckConstraint(_in_list("theme", THEMES), name="users_theme_check"),
        CheckConstraint(_in_list("status", STATUSES), name="users_status_check"),
        CheckConstraint(
            "caregiver_alert_delay_minutes between 5 and 1440",
            name="users_caregiver_delay_check",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    phone: Mapped[str | None] = mapped_column(String(32), nullable=True)
    role: Mapped[str] = mapped_column(String(32), server_default="patient", nullable=False)
    language: Mapped[str] = mapped_column(String(8), server_default="en", nullable=False)
    theme: Mapped[str] = mapped_column(String(16), server_default="system", nullable=False)
    age_confirmed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    status: Mapped[str] = mapped_column(String(16), server_default="active", nullable=False)
    last_synced_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    caregiver_alert_delay_minutes: Mapped[int] = mapped_column(
        Integer, default=60, server_default="60", nullable=False
    )

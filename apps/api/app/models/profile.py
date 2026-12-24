import uuid
from datetime import date
from typing import Any

from sqlalchemy import CheckConstraint, Date, ForeignKey, Index, String, text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, JsonType, SoftDeleteMixin, TimestampMixin

RELATIONS = ("self", "spouse", "child", "parent", "sibling", "other")
SEXES = ("female", "male", "other")
BLOOD_GROUPS = ("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-")


def _in_list(column: str, values: tuple[str, ...]) -> str:
    return f"{column} in ({', '.join(repr(v) for v in values)})"


class Profile(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "profiles"
    __table_args__ = (
        CheckConstraint(_in_list("relation", RELATIONS), name="profiles_relation_check"),
        CheckConstraint("sex is null or " + _in_list("sex", SEXES), name="profiles_sex_check"),
        CheckConstraint(
            "blood_group is null or " + _in_list("blood_group", BLOOD_GROUPS),
            name="profiles_blood_group_check",
        ),
        Index("ix_profiles_owner_user_id", "owner_user_id"),
        Index(
            "uq_profiles_one_self",
            "owner_user_id",
            unique=True,
            postgresql_where=text("relation = 'self' AND deleted_at IS NULL"),
            sqlite_where=text("relation = 'self' AND deleted_at IS NULL"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    owner_user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    relation: Mapped[str] = mapped_column(String(16), nullable=False)
    birth_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    sex: Mapped[str | None] = mapped_column(String(16), nullable=True)
    blood_group: Mapped[str | None] = mapped_column(String(4), nullable=True)
    allergies: Mapped[list[str]] = mapped_column(JsonType, default=list, nullable=False)
    conditions: Mapped[list[str]] = mapped_column(JsonType, default=list, nullable=False)
    emergency_contacts: Mapped[list[dict[str, Any]]] = mapped_column(
        JsonType, default=list, nullable=False
    )

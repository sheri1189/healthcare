import uuid

from sqlalchemy import CheckConstraint, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin

PLATFORMS = ("ios", "android")


class PushToken(Base, TimestampMixin):
    __tablename__ = "push_tokens"
    __table_args__ = (
        CheckConstraint("platform in ('ios', 'android')", name="push_tokens_platform_check"),
        UniqueConstraint("token", name="push_tokens_token_unique"),
        Index("ix_push_tokens_user_id", "user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    token: Mapped[str] = mapped_column(String(255), nullable=False)
    platform: Mapped[str] = mapped_column(String(16), nullable=False)

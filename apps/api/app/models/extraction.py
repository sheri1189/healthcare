import uuid
from typing import Any

from sqlalchemy import Boolean, CheckConstraint, ForeignKey, Index, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, JsonType, TimestampMixin

EXTRACTION_STATUSES = ("pending", "done", "failed")


class Extraction(Base, TimestampMixin):
    __tablename__ = "extractions"
    __table_args__ = (
        CheckConstraint("status in ('pending', 'done', 'failed')", name="extractions_status_check"),
        Index("ix_extractions_document_id", "document_id"),
        Index("ix_extractions_user_created", "user_id", "created_at"),
        Index("ix_extractions_file_hash", "file_hash"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    document_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("documents.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    file_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    provider: Mapped[str] = mapped_column(String(32), nullable=False)
    model: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(16), server_default="pending", nullable=False)
    cached: Mapped[bool] = mapped_column(Boolean, server_default="false", nullable=False)
    result_json: Mapped[dict[str, Any] | None] = mapped_column(JsonType, nullable=True)
    error: Mapped[str | None] = mapped_column(Text, nullable=True)

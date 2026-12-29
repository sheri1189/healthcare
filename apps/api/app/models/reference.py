import uuid
from datetime import date

from sqlalchemy import CheckConstraint, Date, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin

MEDICINE_SOURCES = ("sample", "curated")


class MedicineRef(Base, TimestampMixin):
    __tablename__ = "medicines"
    __table_args__ = (
        CheckConstraint("source in ('sample', 'curated')", name="medicines_source_check"),
        Index("ix_medicines_brand_key", "brand_key"),
        Index("ix_medicines_salt", "salt"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    brand_name: Mapped[str] = mapped_column(String(120), nullable=False)
    brand_key: Mapped[str] = mapped_column(String(120), nullable=False)
    salt: Mapped[str] = mapped_column(String(120), nullable=False)
    strength: Mapped[str | None] = mapped_column(String(40), nullable=True)
    form: Mapped[str | None] = mapped_column(String(40), nullable=True)
    source: Mapped[str] = mapped_column(String(16), server_default="sample", nullable=False)
    source_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    verified_on: Mapped[date | None] = mapped_column(Date, nullable=True)

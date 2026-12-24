"""prescriptions, items, dose schedules and dose logs with row level security

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-24
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

FREQUENCIES = "'once_daily', 'twice_daily', 'thrice_daily', 'every_n_hours', 'weekly', 'as_needed'"


def _id() -> sa.Column[sa.Uuid]:
    return sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False)


def _timestamps() -> list[sa.Column[sa.DateTime]]:
    return [
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    ]


def upgrade() -> None:
    op.create_table(
        "prescriptions",
        _id(),
        sa.Column("profile_id", sa.Uuid(), nullable=False),
        sa.Column("document_id", sa.Uuid(), nullable=True),
        sa.Column("source", sa.String(length=16), server_default="manual", nullable=False),
        sa.Column(
            "verification_status", sa.String(length=16), server_default="unverified", nullable=False
        ),
        *_timestamps(),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["profile_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["document_id"], ["documents.id"], ondelete="SET NULL"),
        sa.CheckConstraint("source in ('manual', 'ai')", name="prescriptions_source_check"),
        sa.CheckConstraint(
            "verification_status in ('unverified', 'verified')",
            name="prescriptions_verification_check",
        ),
    )
    op.create_index("ix_prescriptions_profile_id", "prescriptions", ["profile_id"])
    op.create_index("ix_prescriptions_document_id", "prescriptions", ["document_id"])

    op.create_table(
        "prescription_items",
        _id(),
        sa.Column("prescription_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("strength", sa.String(length=40), nullable=True),
        sa.Column("frequency", sa.String(length=16), nullable=False),
        sa.Column("interval_hours", sa.Integer(), nullable=True),
        sa.Column("weekday", sa.Integer(), nullable=True),
        sa.Column("timing", sa.String(length=16), nullable=True),
        sa.Column("duration_days", sa.Integer(), nullable=True),
        sa.Column("confirmed_at", sa.DateTime(timezone=True), nullable=True),
        *_timestamps(),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["prescription_id"], ["prescriptions.id"], ondelete="CASCADE"),
        sa.CheckConstraint(f"frequency in ({FREQUENCIES})", name="items_frequency_check"),
        sa.CheckConstraint(
            "timing is null or timing in ('before_food', 'after_food', 'with_food', 'any')",
            name="items_timing_check",
        ),
        sa.CheckConstraint(
            "duration_days is null or (duration_days between 1 and 365)",
            name="items_duration_check",
        ),
        sa.CheckConstraint(
            "interval_hours is null or interval_hours in (1, 2, 3, 4, 6, 8, 12)",
            name="items_interval_check",
        ),
        sa.CheckConstraint(
            "weekday is null or (weekday between 0 and 6)", name="items_weekday_check"
        ),
    )
    op.create_index(
        "ix_prescription_items_prescription_id", "prescription_items", ["prescription_id"]
    )

    op.create_table(
        "dose_schedules",
        _id(),
        sa.Column("item_id", sa.Uuid(), nullable=False),
        sa.Column(
            "times",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=True),
        sa.Column("active", sa.Boolean(), server_default="true", nullable=False),
        *_timestamps(),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["item_id"], ["prescription_items.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_dose_schedules_item_id", "dose_schedules", ["item_id"])

    op.create_table(
        "dose_logs",
        _id(),
        sa.Column("schedule_id", sa.Uuid(), nullable=False),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("acted_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("client_id", sa.Uuid(), nullable=False),
        *_timestamps(),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["schedule_id"], ["dose_schedules.id"], ondelete="CASCADE"),
        sa.CheckConstraint("status in ('taken', 'skipped')", name="dose_logs_status_check"),
        sa.UniqueConstraint("client_id", name="uq_dose_logs_client_id"),
        sa.UniqueConstraint("schedule_id", "due_at", name="uq_dose_logs_schedule_due"),
    )
    op.create_index("ix_dose_logs_schedule_id", "dose_logs", ["schedule_id"])

    for table in ("prescriptions", "prescription_items", "dose_schedules", "dose_logs"):
        op.execute(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index("ix_dose_logs_schedule_id", table_name="dose_logs")
    op.drop_table("dose_logs")
    op.drop_index("ix_dose_schedules_item_id", table_name="dose_schedules")
    op.drop_table("dose_schedules")
    op.drop_index("ix_prescription_items_prescription_id", table_name="prescription_items")
    op.drop_table("prescription_items")
    op.drop_index("ix_prescriptions_document_id", table_name="prescriptions")
    op.drop_index("ix_prescriptions_profile_id", table_name="prescriptions")
    op.drop_table("prescriptions")

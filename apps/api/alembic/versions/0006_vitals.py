"""vitals with row level security

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-24
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "vitals",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("profile_id", sa.Uuid(), nullable=False),
        sa.Column("type", sa.String(length=24), nullable=False),
        sa.Column("value_1", sa.Float(), nullable=False),
        sa.Column("value_2", sa.Float(), nullable=True),
        sa.Column("unit", sa.String(length=16), nullable=False),
        sa.Column("measured_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["profile_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.CheckConstraint(
            "type in ('blood_pressure', 'sugar', 'weight')", name="vitals_type_check"
        ),
        sa.CheckConstraint("value_1 > 0", name="vitals_value_check"),
    )
    op.create_index("ix_vitals_profile_measured", "vitals", ["profile_id", "measured_at"])
    op.execute("ALTER TABLE public.vitals ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_index("ix_vitals_profile_measured", table_name="vitals")
    op.drop_table("vitals")

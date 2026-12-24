"""followups

Revision ID: 0009
Revises: 0008
Create Date: 2026-12-24
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0009"
down_revision: str | None = "0008"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "followups",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("profile_id", sa.Uuid(), nullable=False),
        sa.Column("prescription_id", sa.Uuid(), nullable=False),
        sa.Column("day_number", sa.Integer(), nullable=False),
        sa.Column("due_on", sa.Date(), nullable=False),
        sa.Column("answer", sa.String(length=8), nullable=True),
        sa.Column("answered_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["profile_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["prescription_id"], ["prescriptions.id"], ondelete="CASCADE"),
        sa.CheckConstraint("day_number in (3, 7, 14)", name="followups_day_check"),
        sa.CheckConstraint(
            "answer is null or answer in ('better', 'same', 'worse')",
            name="followups_answer_check",
        ),
    )
    op.create_index("ix_followups_profile_due", "followups", ["profile_id", "due_on"])
    op.create_index(
        "ix_followups_prescription", "followups", ["prescription_id", "day_number"], unique=True
    )
    op.execute("ALTER TABLE public.followups ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("followups")

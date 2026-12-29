"""push tokens for caregiver alerts

Revision ID: 0014
Revises: 0013
Create Date: 2026-12-29
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0014"
down_revision: str | None = "0013"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "push_tokens",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("token", sa.String(length=255), nullable=False),
        sa.Column("platform", sa.String(length=16), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.CheckConstraint("platform in ('ios', 'android')", name="push_tokens_platform_check"),
        sa.UniqueConstraint("token", name="push_tokens_token_unique"),
    )
    op.create_index("ix_push_tokens_user_id", "push_tokens", ["user_id"])
    op.execute("ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("push_tokens")

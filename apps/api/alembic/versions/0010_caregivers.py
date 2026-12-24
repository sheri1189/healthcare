"""profile access, caregiver alerts and last sync time

Revision ID: 0010
Revises: 0009
Create Date: 2026-12-24
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0010"
down_revision: str | None = "0009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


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
    op.add_column("users", sa.Column("last_synced_at", sa.DateTime(timezone=True), nullable=True))
    op.create_table(
        "profile_access",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("profile_id", sa.Uuid(), nullable=False),
        sa.Column("grantee_user_id", sa.Uuid(), nullable=True),
        sa.Column("scope", sa.String(length=8), server_default="view", nullable=False),
        sa.Column("invite_hash", sa.String(length=64), nullable=True),
        sa.Column("invite_expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        *_timestamps(),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["profile_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["grantee_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.CheckConstraint("scope in ('view', 'manage')", name="profile_access_scope_check"),
    )
    op.create_index("ix_profile_access_profile", "profile_access", ["profile_id"])
    op.create_index("ix_profile_access_grantee", "profile_access", ["grantee_user_id"])
    op.create_index("ix_profile_access_invite", "profile_access", ["invite_hash"], unique=True)
    op.create_table(
        "caregiver_alerts",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("profile_id", sa.Uuid(), nullable=False),
        sa.Column("grantee_user_id", sa.Uuid(), nullable=False),
        sa.Column("schedule_id", sa.Uuid(), nullable=False),
        sa.Column("due_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("kind", sa.String(length=16), nullable=False),
        sa.Column("seen_at", sa.DateTime(timezone=True), nullable=True),
        *_timestamps(),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["profile_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["grantee_user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["schedule_id"], ["dose_schedules.id"], ondelete="CASCADE"),
        sa.CheckConstraint("kind in ('missed', 'not_synced')", name="caregiver_alerts_kind_check"),
    )
    op.create_index(
        "ix_caregiver_alerts_grantee", "caregiver_alerts", ["grantee_user_id", "created_at"]
    )
    op.create_index(
        "ix_caregiver_alerts_unique",
        "caregiver_alerts",
        ["grantee_user_id", "schedule_id", "due_at"],
        unique=True,
    )
    op.execute("ALTER TABLE public.profile_access ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE public.caregiver_alerts ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("caregiver_alerts")
    op.drop_table("profile_access")
    op.drop_column("users", "last_synced_at")

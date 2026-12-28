"""per-user caregiver alert delay

Revision ID: 0011
Revises: 0010
Create Date: 2026-12-28
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0011"
down_revision: str | None = "0010"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "users",
        sa.Column(
            "caregiver_alert_delay_minutes",
            sa.Integer(),
            server_default="60",
            nullable=False,
        ),
    )
    op.create_check_constraint(
        "users_caregiver_delay_check",
        "users",
        "caregiver_alert_delay_minutes between 5 and 1440",
    )


def downgrade() -> None:
    op.drop_constraint("users_caregiver_delay_check", "users", type_="check")
    op.drop_column("users", "caregiver_alert_delay_minutes")

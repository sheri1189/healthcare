"""medicine source name and verified date

Revision ID: 0015
Revises: 0014
Create Date: 2026-12-29
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0015"
down_revision: str | None = "0014"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("medicines", sa.Column("source_name", sa.String(length=255), nullable=True))
    op.add_column("medicines", sa.Column("verified_on", sa.Date(), nullable=True))


def downgrade() -> None:
    op.drop_column("medicines", "verified_on")
    op.drop_column("medicines", "source_name")

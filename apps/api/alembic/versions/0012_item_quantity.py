"""prescription item quantity for refill estimate

Revision ID: 0012
Revises: 0011
Create Date: 2026-12-28
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0012"
down_revision: str | None = "0011"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("prescription_items", sa.Column("quantity", sa.Integer(), nullable=True))
    op.create_check_constraint(
        "items_quantity_check", "prescription_items", "quantity is null or quantity > 0"
    )


def downgrade() -> None:
    op.drop_constraint("items_quantity_check", "prescription_items", type_="check")
    op.drop_column("prescription_items", "quantity")

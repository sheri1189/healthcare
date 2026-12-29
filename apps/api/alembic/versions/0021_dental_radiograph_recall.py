from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0021"
down_revision: str | None = "0020"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "tooth_records",
        sa.Column(
            "document_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("documents.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.add_column(
        "treatment_plans",
        sa.Column(
            "document_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("documents.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.add_column(
        "plan_sittings",
        sa.Column("recall_reminded_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_tooth_records_document_id", "tooth_records", ["document_id"])
    op.create_index("ix_treatment_plans_document_id", "treatment_plans", ["document_id"])


def downgrade() -> None:
    op.drop_index("ix_treatment_plans_document_id", table_name="treatment_plans")
    op.drop_index("ix_tooth_records_document_id", table_name="tooth_records")
    op.drop_column("plan_sittings", "recall_reminded_at")
    op.drop_column("treatment_plans", "document_id")
    op.drop_column("tooth_records", "document_id")

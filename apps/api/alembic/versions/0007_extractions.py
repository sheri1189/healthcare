"""extractions and the ai_extraction consent type

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-24
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

OLD_TYPES = "'terms', 'privacy', 'upload_documents', 'share_record', 'caregiver_alerts'"
NEW_TYPES = OLD_TYPES + ", 'ai_extraction'"


def upgrade() -> None:
    op.drop_constraint("consents_type_check", "consents", type_="check")
    op.create_check_constraint("consents_type_check", "consents", f"type in ({NEW_TYPES})")
    op.create_table(
        "extractions",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("document_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("file_hash", sa.String(length=64), nullable=False),
        sa.Column("provider", sa.String(length=32), nullable=False),
        sa.Column("model", sa.String(length=64), nullable=False),
        sa.Column("status", sa.String(length=16), server_default="pending", nullable=False),
        sa.Column("cached", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("result_json", sa.dialects.postgresql.JSONB(), nullable=True),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["document_id"], ["documents.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.CheckConstraint(
            "status in ('pending', 'done', 'failed')", name="extractions_status_check"
        ),
    )
    op.create_index("ix_extractions_document_id", "extractions", ["document_id"])
    op.create_index("ix_extractions_user_created", "extractions", ["user_id", "created_at"])
    op.create_index("ix_extractions_file_hash", "extractions", ["file_hash"])
    op.execute("ALTER TABLE public.extractions ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("extractions")
    op.drop_constraint("consents_type_check", "consents", type_="check")
    op.create_check_constraint("consents_type_check", "consents", f"type in ({OLD_TYPES})")

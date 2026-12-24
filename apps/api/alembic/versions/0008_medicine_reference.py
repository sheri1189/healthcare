"""sample medicine reference table for the duplicate salt rule

Revision ID: 0008
Revises: 0007
Create Date: 2026-12-24
"""
import re
import uuid
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0008"
down_revision: str | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

SAMPLE_ROWS = (
    ('Fevrex', 'paracetamol', '500 mg', 'tablet'),
    ('Painoff', 'paracetamol', '500 mg', 'tablet'),
    ('Paracetamol', 'paracetamol', None, None),
    ('Examplefen', 'ibuprofen', '120 mg/5 ml', 'syrup'),
    ('Ibuprofen', 'ibuprofen', None, None),
    ('Demoprazole', 'omeprazole', '20 mg', 'capsule'),
    ('Omeprazole', 'omeprazole', None, None),
    ('Samplecillin', 'amoxicillin', '500 mg', 'tablet'),
    ('Amoxicillin', 'amoxicillin', None, None),
    ('Demovit-C', 'ascorbic acid', None, 'capsule'),
    ('Allerfree', 'cetirizine', '10 mg', 'tablet'),
    ('Cetirizine', 'cetirizine', None, None),
    ('Coughsoothe', 'dextromethorphan', None, 'syrup'),
    ('Metformin', 'metformin', None, None),
    ('Amlodipine', 'amlodipine', None, None),
)


def brand_key(value: str) -> str:
    return re.sub(r"[^a-z0-9]", "", value.lower())


def upgrade() -> None:
    table = op.create_table(
        "medicines",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("brand_name", sa.String(length=120), nullable=False),
        sa.Column("brand_key", sa.String(length=120), nullable=False),
        sa.Column("salt", sa.String(length=120), nullable=False),
        sa.Column("strength", sa.String(length=40), nullable=True),
        sa.Column("form", sa.String(length=40), nullable=True),
        sa.Column("source", sa.String(length=16), server_default="sample", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint("source in ('sample', 'curated')", name="medicines_source_check"),
    )
    op.create_index("ix_medicines_brand_key", "medicines", ["brand_key"])
    op.create_index("ix_medicines_salt", "medicines", ["salt"])
    op.bulk_insert(
        table,
        [
            {
                "id": uuid.uuid4(),
                "brand_name": name,
                "brand_key": brand_key(name),
                "salt": salt,
                "strength": strength,
                "form": form,
                "source": "sample",
            }
            for name, salt, strength, form in SAMPLE_ROWS
        ],
    )
    op.execute("ALTER TABLE public.medicines ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.drop_table("medicines")

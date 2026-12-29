from collections.abc import Sequence

from alembic import op

revision: str = "0019"
down_revision: str | None = "0018"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE prescriptions ADD COLUMN claimed_by UUID "
        "REFERENCES users (id) ON DELETE SET NULL"
    )
    op.execute("ALTER TABLE prescriptions ADD COLUMN claimed_at TIMESTAMP WITH TIME ZONE")
    op.execute("CREATE INDEX ix_prescriptions_claimed_by ON prescriptions (claimed_by)")


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_prescriptions_claimed_by")
    op.execute("ALTER TABLE prescriptions DROP COLUMN IF EXISTS claimed_at")
    op.execute("ALTER TABLE prescriptions DROP COLUMN IF EXISTS claimed_by")

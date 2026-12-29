from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0020"
down_revision: str | None = "0019"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TABLES = (
    "colleges",
    "quota_requirements",
    "student_profiles",
    "supervisor_colleges",
    "student_cases",
    "match_requests",
)


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    ]


def upgrade() -> None:
    op.execute("ALTER TABLE professionals DROP CONSTRAINT IF EXISTS professionals_type_check")
    op.execute(
        "ALTER TABLE professionals ADD CONSTRAINT professionals_type_check "
        "CHECK (type in ('doctor', 'dentist', 'pharmacist', 'student', 'supervisor'))"
    )
    op.execute("ALTER TABLE consents DROP CONSTRAINT IF EXISTS consents_type_check")
    op.execute(
        "ALTER TABLE consents ADD CONSTRAINT consents_type_check CHECK (type in "
        "('terms', 'privacy', 'upload_documents', 'share_record', 'caregiver_alerts', "
        "'ai_extraction', 'clinician_alerts', 'student_matching'))"
    )
    op.create_table(
        "colleges",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("city", sa.String(100), nullable=False),
        sa.Column("verified", sa.Boolean(), server_default="false", nullable=False),
        *_timestamps(),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_colleges_verified", "colleges", ["verified"])
    op.create_table(
        "quota_requirements",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "college_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("colleges.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("year", sa.Integer(), nullable=False),
        sa.Column("department", sa.String(100), nullable=False),
        sa.Column("procedure", sa.String(200), nullable=False),
        sa.Column("required_count", sa.Integer(), nullable=False),
        *_timestamps(),
        sa.UniqueConstraint(
            "college_id", "year", "department", "procedure", name="uq_quota_requirements_scope"
        ),
        sa.CheckConstraint("year between 1 and 6", name="quota_requirements_year_check"),
        sa.CheckConstraint("required_count > 0", name="quota_requirements_count_check"),
    )
    op.create_index("ix_quota_requirements_college", "quota_requirements", ["college_id", "year"])
    op.create_table(
        "student_profiles",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "college_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("colleges.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("year", sa.Integer(), nullable=False),
        *_timestamps(),
        sa.UniqueConstraint("user_id", name="uq_student_profiles_user_id"),
        sa.CheckConstraint("year between 1 and 6", name="student_profiles_year_check"),
    )
    op.create_index("ix_student_profiles_college", "student_profiles", ["college_id"])
    op.create_table(
        "supervisor_colleges",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "college_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("colleges.id", ondelete="CASCADE"),
            nullable=False,
        ),
        *_timestamps(),
        sa.UniqueConstraint("user_id", "college_id", name="uq_supervisor_colleges_pair"),
    )
    op.create_index("ix_supervisor_colleges_college", "supervisor_colleges", ["college_id"])
    op.create_table(
        "student_cases",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "student_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "requirement_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("quota_requirements.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("anonymized_ref", sa.String(64), nullable=False),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(16), server_default="draft", nullable=False),
        sa.Column(
            "supervisor_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("remarks", sa.Text(), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        *_timestamps(),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "status in ('draft', 'submitted', 'approved', 'rejected')",
            name="student_cases_status_check",
        ),
    )
    op.create_index("ix_student_cases_student", "student_cases", ["student_id", "status"])
    op.create_index("ix_student_cases_supervisor", "student_cases", ["supervisor_id", "status"])
    op.create_table(
        "match_requests",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "profile_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("profiles.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "patient_user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "college_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("colleges.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "clinic_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("clinics.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("procedure", sa.String(200), nullable=False),
        sa.Column("city", sa.String(100), nullable=False),
        sa.Column("status", sa.String(16), server_default="open", nullable=False),
        sa.Column(
            "student_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "supervisor_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("confirmed_at", sa.DateTime(timezone=True), nullable=True),
        *_timestamps(),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint(
            "status in ('open', 'matched', 'confirmed', 'cancelled', 'completed')",
            name="match_requests_status_check",
        ),
    )
    op.create_index("ix_match_requests_status_college", "match_requests", ["status", "college_id"])
    op.create_index("ix_match_requests_patient", "match_requests", ["patient_user_id", "status"])
    for table in TABLES:
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    for table in reversed(TABLES):
        op.drop_table(table)
    op.execute("ALTER TABLE consents DROP CONSTRAINT IF EXISTS consents_type_check")
    op.execute(
        "ALTER TABLE consents ADD CONSTRAINT consents_type_check CHECK (type in "
        "('terms', 'privacy', 'upload_documents', 'share_record', 'caregiver_alerts', "
        "'ai_extraction', 'clinician_alerts'))"
    )
    op.execute("ALTER TABLE professionals DROP CONSTRAINT IF EXISTS professionals_type_check")
    op.execute(
        "ALTER TABLE professionals ADD CONSTRAINT professionals_type_check "
        "CHECK (type in ('doctor', 'dentist', 'pharmacist'))"
    )

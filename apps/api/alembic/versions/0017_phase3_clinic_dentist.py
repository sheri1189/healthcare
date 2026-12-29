"""phase 3 clinic and dentist

Revision ID: 0017
Revises: 0016
Create Date: 2026-12-29
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0017"
down_revision: str | None = "0016"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "professionals",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("type", sa.String(length=16), nullable=False),
        sa.Column("registration_no", sa.String(length=64), nullable=False),
        sa.Column("council", sa.String(length=120), nullable=False),
        sa.Column("status", sa.String(length=16), server_default="pending", nullable=False),
        sa.Column("verified_by", sa.Uuid(), nullable=True),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", name="uq_professionals_user_id"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.CheckConstraint("type in ('doctor', 'dentist')", name="professionals_type_check"),
        sa.CheckConstraint(
            "status in ('pending', 'verified', 'rejected')", name="professionals_status_check"
        ),
        sa.ForeignKeyConstraint(["verified_by"], ["users.id"], ondelete="SET NULL"),
    )
    op.create_index("ix_professionals_status", "professionals", ["status"])
    op.execute("ALTER TABLE public.professionals ENABLE ROW LEVEL SECURITY")
    op.create_table(
        "clinics",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("type", sa.String(length=16), server_default="clinic", nullable=False),
        sa.Column("city", sa.String(length=80), nullable=False),
        sa.Column("address", sa.String(length=300), nullable=False),
        sa.Column("lat", sa.Float(), nullable=True),
        sa.Column("lng", sa.Float(), nullable=True),
        sa.Column("timings", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("phone", sa.String(length=32), nullable=True),
        sa.Column("is_teaching", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint(
            "type in ('clinic', 'dental', 'hospital', 'teaching')", name="clinics_type_check"
        ),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_clinics_owner_id", "clinics", ["owner_id"])
    op.create_index("ix_clinics_city", "clinics", ["city"])
    op.execute("ALTER TABLE public.clinics ENABLE ROW LEVEL SECURITY")
    op.create_table(
        "clinic_staff",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("clinic_id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("role", sa.String(length=16), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["clinic_id"], ["clinics.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("clinic_id", "user_id", name="uq_clinic_staff_clinic_user"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.CheckConstraint(
            "role in ('owner', 'doctor', 'dentist', 'receptionist')", name="clinic_staff_role_check"
        ),
    )
    op.create_index("ix_clinic_staff_user_id", "clinic_staff", ["user_id"])
    op.execute("ALTER TABLE public.clinic_staff ENABLE ROW LEVEL SECURITY")
    op.create_table(
        "price_items",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("clinic_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("category", sa.String(length=80), nullable=False),
        sa.Column("min_price", sa.Integer(), nullable=False),
        sa.Column("max_price", sa.Integer(), nullable=False),
        sa.Column("updated_on", sa.Date(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint("max_price >= min_price", name="price_items_max_check"),
        sa.ForeignKeyConstraint(["clinic_id"], ["clinics.id"], ondelete="CASCADE"),
        sa.CheckConstraint("min_price >= 0", name="price_items_min_check"),
    )
    op.create_index("ix_price_items_clinic_id", "price_items", ["clinic_id"])
    op.execute("ALTER TABLE public.price_items ENABLE ROW LEVEL SECURITY")
    op.create_table(
        "appointments",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("clinic_id", sa.Uuid(), nullable=False),
        sa.Column("profile_id", sa.Uuid(), nullable=False),
        sa.Column("professional_id", sa.Uuid(), nullable=True),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("status", sa.String(length=16), server_default="booked", nullable=False),
        sa.Column("reason", sa.String(length=300), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["professional_id"], ["professionals.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["profile_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.CheckConstraint(
            "status in ('booked', 'confirmed', 'cancelled', 'completed', 'no_show')",
            name="appointments_status_check",
        ),
        sa.ForeignKeyConstraint(["clinic_id"], ["clinics.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_appointments_clinic_starts", "appointments", ["clinic_id", "starts_at"])
    op.create_index("ix_appointments_professional_id", "appointments", ["professional_id"])
    op.create_index("ix_appointments_profile_id", "appointments", ["profile_id"])
    op.execute("ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY")
    op.create_table(
        "queue_tokens",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("clinic_id", sa.Uuid(), nullable=False),
        sa.Column("professional_id", sa.Uuid(), nullable=True),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("profile_id", sa.Uuid(), nullable=False),
        sa.Column("status", sa.String(length=16), server_default="waiting", nullable=False),
        sa.Column("called_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("done_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["professional_id"], ["professionals.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["clinic_id"], ["clinics.id"], ondelete="CASCADE"),
        sa.CheckConstraint(
            "status in ('waiting', 'called', 'done', 'skipped', 'cancelled')",
            name="queue_tokens_status_check",
        ),
        sa.ForeignKeyConstraint(["profile_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.UniqueConstraint(
            "clinic_id", "date", "number", name="uq_queue_tokens_clinic_date_number"
        ),
    )
    op.create_index(
        "uq_queue_tokens_one_active",
        "queue_tokens",
        ["clinic_id", "profile_id", "date"],
        unique=True,
        postgresql_where=sa.text("status in ('waiting', 'called')"),
    )
    op.create_index(
        "ix_queue_tokens_clinic_date_status", "queue_tokens", ["clinic_id", "date", "status"]
    )
    op.create_index("ix_queue_tokens_profile_id", "queue_tokens", ["profile_id"])
    op.execute("ALTER TABLE public.queue_tokens ENABLE ROW LEVEL SECURITY")
    op.create_table(
        "visits",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("profile_id", sa.Uuid(), nullable=False),
        sa.Column("professional_id", sa.Uuid(), nullable=False),
        sa.Column("clinic_id", sa.Uuid(), nullable=True),
        sa.Column("date", sa.Date(), nullable=False),
        sa.Column("type", sa.String(length=16), server_default="consultation", nullable=False),
        sa.Column("notes", sa.Text(), nullable=False),
        sa.Column("followup_on", sa.Date(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["profile_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.CheckConstraint(
            "type in ('consultation', 'follow_up', 'dental', 'procedure', 'other')",
            name="visits_type_check",
        ),
        sa.ForeignKeyConstraint(["clinic_id"], ["clinics.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["professional_id"], ["professionals.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_visits_clinic_id", "visits", ["clinic_id"])
    op.create_index("ix_visits_profile_id", "visits", ["profile_id"])
    op.create_index("ix_visits_professional_id", "visits", ["professional_id"])
    op.execute("ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY")
    op.create_table(
        "tooth_records",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("profile_id", sa.Uuid(), nullable=False),
        sa.Column("professional_id", sa.Uuid(), nullable=True),
        sa.Column("tooth_fdi", sa.Integer(), nullable=False),
        sa.Column("surface", sa.String(length=16), server_default="whole", nullable=False),
        sa.Column("condition", sa.String(length=24), nullable=False),
        sa.Column("procedure", sa.String(length=160), nullable=True),
        sa.Column("status", sa.String(length=16), server_default="recorded", nullable=False),
        sa.Column("recorded_on", sa.Date(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint(
            "status in ('recorded', 'planned', 'treated')", name="tooth_records_status_check"
        ),
        sa.CheckConstraint(
            "surface in ('whole', 'mesial', 'distal', 'occlusal', 'buccal', 'lingual', 'incisal')",
            name="tooth_records_surface_check",
        ),
        sa.CheckConstraint(
            "condition in ('healthy', 'caries', 'filled', 'crown', 'missing', 'root_canal', 'implant', 'other')",
            name="tooth_records_condition_check",
        ),
        sa.UniqueConstraint(
            "profile_id", "tooth_fdi", "surface", name="uq_tooth_records_profile_tooth_surface"
        ),
        sa.ForeignKeyConstraint(["professional_id"], ["professionals.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["profile_id"], ["profiles.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_tooth_records_profile_id", "tooth_records", ["profile_id"])
    op.execute("ALTER TABLE public.tooth_records ENABLE ROW LEVEL SECURITY")
    op.create_table(
        "treatment_plans",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("profile_id", sa.Uuid(), nullable=False),
        sa.Column("professional_id", sa.Uuid(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("estimate", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=16), server_default="active", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["professional_id"], ["professionals.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["profile_id"], ["profiles.id"], ondelete="CASCADE"),
        sa.CheckConstraint(
            "estimate is null or estimate >= 0", name="treatment_plans_estimate_check"
        ),
        sa.CheckConstraint(
            "status in ('active', 'completed', 'cancelled')", name="treatment_plans_status_check"
        ),
    )
    op.create_index("ix_treatment_plans_professional_id", "treatment_plans", ["professional_id"])
    op.create_index("ix_treatment_plans_profile_id", "treatment_plans", ["profile_id"])
    op.execute("ALTER TABLE public.treatment_plans ENABLE ROW LEVEL SECURITY")
    op.create_table(
        "plan_sittings",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("plan_id", sa.Uuid(), nullable=False),
        sa.Column("sequence", sa.Integer(), nullable=False),
        sa.Column("scheduled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("procedure", sa.String(length=200), nullable=False),
        sa.Column("teeth", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("status", sa.String(length=16), server_default="scheduled", nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint(
            "status in ('scheduled', 'done', 'cancelled', 'missed')",
            name="plan_sittings_status_check",
        ),
        sa.ForeignKeyConstraint(["plan_id"], ["treatment_plans.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_plan_sittings_scheduled_at", "plan_sittings", ["scheduled_at"])
    op.create_index("ix_plan_sittings_plan_id", "plan_sittings", ["plan_id"])
    op.execute("ALTER TABLE public.plan_sittings ENABLE ROW LEVEL SECURITY")
    op.create_table(
        "clinician_alerts",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("professional_id", sa.Uuid(), nullable=False),
        sa.Column("profile_id", sa.Uuid(), nullable=False),
        sa.Column("followup_id", sa.Uuid(), nullable=True),
        sa.Column("clinic_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(length=16), server_default="unread", nullable=False),
        sa.Column("read_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint("status in ('unread', 'read')", name="clinician_alerts_status_check"),
        sa.ForeignKeyConstraint(["clinic_id"], ["clinics.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["professional_id"], ["professionals.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["followup_id"], ["followups.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["profile_id"], ["profiles.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_clinician_alerts_profile_id", "clinician_alerts", ["profile_id"])
    op.create_index("ix_clinician_alerts_professional_id", "clinician_alerts", ["professional_id"])
    op.execute("ALTER TABLE public.clinician_alerts ENABLE ROW LEVEL SECURITY")
    op.add_column("prescriptions", sa.Column("visit_id", sa.Uuid(), nullable=True))
    op.create_foreign_key(
        "fk_prescriptions_visit_id",
        "prescriptions",
        "visits",
        ["visit_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.drop_constraint("consents_type_check", "consents", type_="check")
    op.create_check_constraint(
        "consents_type_check",
        "consents",
        "type in ('terms', 'privacy', 'upload_documents', 'share_record', "
        "'caregiver_alerts', 'ai_extraction', 'clinician_alerts')",
    )


def downgrade() -> None:
    op.drop_constraint("consents_type_check", "consents", type_="check")
    op.create_check_constraint(
        "consents_type_check",
        "consents",
        "type in ('terms', 'privacy', 'upload_documents', 'share_record', "
        "'caregiver_alerts', 'ai_extraction')",
    )
    op.drop_constraint("fk_prescriptions_visit_id", "prescriptions", type_="foreignkey")
    op.drop_column("prescriptions", "visit_id")
    op.drop_table("clinician_alerts")
    op.drop_table("plan_sittings")
    op.drop_table("treatment_plans")
    op.drop_table("tooth_records")
    op.drop_table("visits")
    op.drop_table("queue_tokens")
    op.drop_table("appointments")
    op.drop_table("price_items")
    op.drop_table("clinic_staff")
    op.drop_table("clinics")
    op.drop_table("professionals")

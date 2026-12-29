from typing import cast

from sqlalchemy import CheckConstraint, Table

from app.models import Base, Job, User


def test_tables_registered() -> None:
    assert set(Base.metadata.tables) == {
        "users",
        "jobs",
        "profiles",
        "consents",
        "audit_logs",
        "documents",
        "prescriptions",
        "prescription_items",
        "dose_schedules",
        "dose_logs",
        "vitals",
        "caregiver_alerts",
        "push_tokens",
        "share_links",
        "extractions",
        "followups",
        "profile_access",
        "medicines",
        "professionals",
        "clinics",
        "clinic_staff",
        "price_items",
        "appointments",
        "queue_tokens",
        "visits",
        "tooth_records",
        "treatment_plans",
        "plan_sittings",
        "clinician_alerts",
        "pharmacist_reviews",
        "drug_alerts",
        "alert_reports",
        "donors",
        "blood_requests",
        "donor_blocks",
        "donor_reports",
        "aid_programs",
        "colleges",
        "quota_requirements",
        "student_profiles",
        "supervisor_colleges",
        "student_cases",
        "match_requests",
    }


def test_users_columns() -> None:
    columns = set(User.__table__.columns.keys())
    assert {
        "id",
        "phone",
        "role",
        "language",
        "theme",
        "age_confirmed_at",
        "status",
        "created_at",
        "updated_at",
        "deleted_at",
    } <= columns


def test_jobs_columns() -> None:
    columns = set(Job.__table__.columns.keys())
    assert {
        "id",
        "type",
        "payload",
        "run_at",
        "attempts",
        "status",
        "last_error",
        "created_at",
        "updated_at",
    } <= columns


def test_language_constraint_lists_supported_languages() -> None:
    from app.models.user import LANGUAGES

    assert LANGUAGES == ("en", "de", "ar", "fr", "es", "tr")
    table = cast(Table, User.__table__)
    names = {
        str(c.name): str(c.sqltext) for c in table.constraints if isinstance(c, CheckConstraint)
    }
    assert "'ur'" not in names["users_language_check"]
    assert "'tr'" in names["users_language_check"]

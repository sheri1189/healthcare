from app.models import Base, Job, User


def test_tables_registered() -> None:
    assert set(Base.metadata.tables) == {"users", "jobs"}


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

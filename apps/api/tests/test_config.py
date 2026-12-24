import pytest
from pydantic import ValidationError

from app.core.config import APP_NAME, Settings, get_settings


def test_app_name_constant() -> None:
    assert APP_NAME == "Shifora"
    assert get_settings().app_name == "Shifora"


def test_database_url_is_normalized_for_asyncpg(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql://user:pass@host:5432/db")
    assert Settings().database_url == "postgresql+asyncpg://user:pass@host:5432/db"
    monkeypatch.setenv("DATABASE_URL", "postgres://user:pass@host:5432/db")
    assert Settings().database_url == "postgresql+asyncpg://user:pass@host:5432/db"


def test_async_database_url_is_unchanged(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql+asyncpg://user:pass@host:5432/db")
    assert Settings().database_url == "postgresql+asyncpg://user:pass@host:5432/db"


def test_gemini_tier_accepts_only_free_or_paid(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GEMINI_TIER", "paid")
    assert Settings().gemini_tier == "paid"
    monkeypatch.setenv("GEMINI_TIER", "enterprise")
    with pytest.raises(ValidationError):
        Settings()


def test_secrets_are_not_exposed_in_repr(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SUPABASE_SECRET_KEY", "super-secret-value")
    monkeypatch.setenv("GEMINI_API_KEY", "another-secret-value")
    rendered = repr(Settings())
    assert "super-secret-value" not in rendered
    assert "another-secret-value" not in rendered


def test_supabase_url_trailing_slash_removed(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co/")
    assert Settings().supabase_url == "https://example.supabase.co"

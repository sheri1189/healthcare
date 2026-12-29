import pytest

from app.ai.factory import get_extractor
from app.ai.gemini import GeminiExtractor
from app.ai.mock import MockExtractor
from app.core.config import get_settings
from app.core.errors import ApiError


def configure(monkeypatch: pytest.MonkeyPatch, **values: str) -> None:
    for name, value in values.items():
        monkeypatch.setenv(name, value)
    get_settings.cache_clear()
    get_extractor.cache_clear()


@pytest.fixture(autouse=True)
def clear_caches() -> object:
    yield
    get_settings.cache_clear()
    get_extractor.cache_clear()


def test_free_tier_uses_mock_for_bundled_samples(monkeypatch: pytest.MonkeyPatch) -> None:
    configure(
        monkeypatch, AI_PROVIDER="gemini", GEMINI_TIER="free", GEMINI_API_KEY="", GEMINI_MODEL=""
    )
    assert isinstance(get_extractor(), MockExtractor)


def test_paid_tier_without_key_is_unavailable(monkeypatch: pytest.MonkeyPatch) -> None:
    configure(
        monkeypatch, AI_PROVIDER="gemini", GEMINI_TIER="paid", GEMINI_API_KEY="", GEMINI_MODEL=""
    )
    with pytest.raises(ApiError) as caught:
        get_extractor()
    assert caught.value.code == "ai_unavailable"


def test_paid_tier_with_key_uses_gemini(monkeypatch: pytest.MonkeyPatch) -> None:
    configure(
        monkeypatch,
        AI_PROVIDER="gemini",
        GEMINI_TIER="paid",
        GEMINI_API_KEY="test-key",
        GEMINI_MODEL="test-model",
    )
    assert isinstance(get_extractor(), GeminiExtractor)


def test_free_tier_with_key_uses_gemini_for_bundled_samples(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    configure(
        monkeypatch,
        AI_PROVIDER="gemini",
        GEMINI_TIER="free",
        GEMINI_API_KEY="test-key",
        GEMINI_MODEL="test-model",
    )
    assert isinstance(get_extractor(), GeminiExtractor)


def test_mock_provider_stays_mock_even_with_key(monkeypatch: pytest.MonkeyPatch) -> None:
    configure(
        monkeypatch,
        AI_PROVIDER="mock",
        GEMINI_TIER="free",
        GEMINI_API_KEY="test-key",
        GEMINI_MODEL="test-model",
    )
    assert isinstance(get_extractor(), MockExtractor)

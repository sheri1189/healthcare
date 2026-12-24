import pytest

from app.ai.guard import ensure_ai_allowed
from app.core.config import Settings
from app.core.errors import ApiError
from app.models.document import Document
from app.services.samples import SAMPLES_DIR, sample_hashes


def document(is_sample: bool) -> Document:
    return Document(
        type="prescription",
        file_path="x",
        file_hash="0" * 64,
        mime="image/png",
        size=1,
        is_sample=is_sample,
    )


def test_free_tier_blocks_user_uploads() -> None:
    settings = Settings(gemini_tier="free")
    with pytest.raises(ApiError) as caught:
        ensure_ai_allowed(settings, document(False))
    assert caught.value.status_code == 403
    assert caught.value.code == "ai_blocked_free_tier"


def test_free_tier_allows_bundled_samples() -> None:
    ensure_ai_allowed(Settings(gemini_tier="free"), document(True))


def test_paid_tier_allows_uploads() -> None:
    ensure_ai_allowed(Settings(gemini_tier="paid"), document(False))


def test_samples_are_bundled() -> None:
    assert SAMPLES_DIR.is_dir()
    assert len(sample_hashes()) >= 1

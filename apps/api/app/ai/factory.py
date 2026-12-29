from functools import lru_cache

from app.ai.base import DocumentExtractor
from app.ai.gemini import GeminiExtractor
from app.ai.mock import MockExtractor
from app.core.config import get_settings
from app.core.errors import ApiError


@lru_cache
def get_extractor() -> DocumentExtractor:
    settings = get_settings()
    if settings.ai_provider == "mock":
        return MockExtractor()
    key = settings.gemini_api_key.get_secret_value()
    if not key or not settings.gemini_model:
        if settings.gemini_tier == "free":
            return MockExtractor()
        raise ApiError(
            503, "ai_unavailable", "Reading documents is not available. Enter the medicines by hand"
        )
    return GeminiExtractor(key, settings.gemini_model)

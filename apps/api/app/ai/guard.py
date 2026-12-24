from app.core.config import Settings
from app.core.errors import ApiError
from app.models.document import Document


def ensure_ai_allowed(settings: Settings, document: Document) -> None:
    if settings.gemini_tier == "paid":
        return
    if not document.is_sample:
        raise ApiError(
            403,
            "ai_blocked_free_tier",
            "The free AI tier accepts only the bundled sample documents. "
            "Enter the medicines by hand instead",
        )

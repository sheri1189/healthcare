from typing import Protocol

from app.ai.types import ExtractionResult


class ExtractorError(Exception):
    code = "extractor_error"
    retryable = False


class ExtractorRateLimited(ExtractorError):
    code = "rate_limited"
    retryable = True

    def __init__(self, retry_after: float | None = None) -> None:
        super().__init__(self.code)
        self.retry_after = retry_after


class ExtractorUnavailable(ExtractorError):
    code = "unavailable"
    retryable = True


class ExtractorInvalid(ExtractorError):
    code = "invalid_response"
    retryable = False


class DocumentExtractor(Protocol):
    provider: str
    model: str

    async def extract(self, image: bytes, mime: str) -> ExtractionResult: ...

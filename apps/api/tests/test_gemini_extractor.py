from types import SimpleNamespace
from typing import Any

import pytest
from google.genai import errors

from app.ai.base import ExtractorInvalid, ExtractorRateLimited, ExtractorUnavailable
from app.ai.gemini import SYSTEM_INSTRUCTION, GeminiExtractor

VALID = (
    '{"document_type":"prescription","items":[{"raw_text":"Tab. Samplecillin 500 mg",'
    '"name":"Samplecillin","strength":"500 mg","frequency":null,"timing":"  ",'
    '"duration_days":5,"confidence":"high"}],"unreadable_parts":[]}'
)


class FakeModels:
    def __init__(self, outcome: Any) -> None:
        self.outcome = outcome
        self.config: Any = None

    async def generate_content(self, **kwargs: Any) -> Any:
        self.config = kwargs["config"]
        if isinstance(self.outcome, Exception):
            raise self.outcome
        return SimpleNamespace(text=self.outcome)


def build(outcome: Any) -> tuple[GeminiExtractor, FakeModels]:
    models = FakeModels(outcome)
    client = SimpleNamespace(aio=SimpleNamespace(models=models))
    return GeminiExtractor("test-key", "test-model", client), models


async def test_valid_response_is_parsed_and_blank_becomes_null() -> None:
    extractor, models = build(VALID)
    result = await extractor.extract(b"image", "image/png")
    assert result.items[0].name == "Samplecillin"
    assert result.items[0].timing is None
    assert models.config.system_instruction == SYSTEM_INSTRUCTION
    assert models.config.response_mime_type == "application/json"


async def test_invalid_json_is_rejected() -> None:
    extractor, _ = build('{"document_type":"prescription","items":[{"name":"x"}]}')
    with pytest.raises(ExtractorInvalid):
        await extractor.extract(b"image", "image/png")


async def test_empty_response_is_rejected() -> None:
    extractor, _ = build("")
    with pytest.raises(ExtractorInvalid):
        await extractor.extract(b"image", "image/png")


async def test_429_is_retryable() -> None:
    extractor, _ = build(errors.ClientError(429, {"error": {"message": "quota"}}))
    with pytest.raises(ExtractorRateLimited):
        await extractor.extract(b"image", "image/png")


async def test_server_error_is_retryable() -> None:
    extractor, _ = build(errors.ServerError(503, {"error": {"message": "busy"}}))
    with pytest.raises(ExtractorUnavailable):
        await extractor.extract(b"image", "image/png")


async def test_other_client_error_is_not_retryable() -> None:
    extractor, _ = build(errors.ClientError(400, {"error": {"message": "bad"}}))
    with pytest.raises(ExtractorInvalid):
        await extractor.extract(b"image", "image/png")

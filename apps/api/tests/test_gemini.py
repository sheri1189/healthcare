import asyncio
import json
from types import SimpleNamespace
from typing import Any

import pytest
from google.genai import errors

from app.ai.base import ExtractorInvalid
from app.ai.gemini import GeminiExtractor, response_json_schema, safe_error_message


def test_response_schema_is_cleaned_and_inlined() -> None:
    schema = response_json_schema()
    text = json.dumps(schema)
    assert "$defs" not in text
    assert "$ref" not in text
    assert "maxLength" not in text
    assert "title" not in text
    assert schema["properties"]["items"]["items"]["properties"]["name"]


def test_safe_error_message_redacts_keys() -> None:
    error = SimpleNamespace(message="bad request api_key=secret123 x-goog-api-key: abc")
    message = safe_error_message(error)  # type: ignore[arg-type]
    assert "secret123" not in message
    assert "abc" not in message


class FakeModels:
    def __init__(self, error: Exception | None = None) -> None:
        self.error = error
        self.config: Any = None

    async def generate_content(self, **kwargs: object) -> object:
        self.config = kwargs["config"]
        if self.error is not None:
            raise self.error
        return SimpleNamespace(
            text=json.dumps({"document_type": "prescription", "items": [], "unreadable_parts": []})
        )


def extractor_with(models: FakeModels) -> GeminiExtractor:
    client = SimpleNamespace(aio=SimpleNamespace(models=models))
    return GeminiExtractor("test-key", "gemini-3.5-flash-lite", client=client)


def test_request_uses_clean_json_schema_without_temperature() -> None:
    models = FakeModels()
    result = asyncio.run(extractor_with(models).extract(b"image", "image/png"))
    assert result.document_type == "prescription"
    assert models.config.response_json_schema is not None
    assert models.config.temperature is None


def test_client_error_logs_message_and_raises_invalid(
    caplog: pytest.LogCaptureFixture,
) -> None:
    error = errors.ClientError(
        400, {"error": {"message": "schema is invalid", "status": "INVALID_ARGUMENT"}}
    )
    with caplog.at_level("WARNING", logger="shifora.ai"), pytest.raises(ExtractorInvalid):
        asyncio.run(extractor_with(FakeModels(error)).extract(b"image", "image/png"))
    assert "schema is invalid" in caplog.text

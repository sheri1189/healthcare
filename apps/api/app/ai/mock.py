import json
from pathlib import Path

from app.ai.types import ExtractionResult
from app.services.files import clean_upload, sha256_hex

SAMPLES_DIR = Path(__file__).resolve().parents[2] / "samples"
INDEX_FILE = SAMPLES_DIR / "index.json"


def load_expected() -> dict[str, ExtractionResult]:
    expected: dict[str, ExtractionResult] = {}
    if not INDEX_FILE.is_file():
        return expected
    for entry in json.loads(INDEX_FILE.read_text(encoding="utf-8")):
        path = SAMPLES_DIR / entry["file"]
        if not path.is_file():
            continue
        raw = path.read_bytes()
        result = ExtractionResult.model_validate(entry["expected"])
        expected[sha256_hex(raw)] = result
        expected[clean_upload(raw).sha256] = result
    return expected


class MockExtractor:
    provider = "mock"
    model = "mock-1"

    def __init__(
        self, results: dict[str, ExtractionResult] | None = None, fail_with: Exception | None = None
    ) -> None:
        self._results = results if results is not None else load_expected()
        self._fail_with = fail_with
        self.calls = 0

    async def extract(self, image: bytes, mime: str) -> ExtractionResult:
        self.calls += 1
        if self._fail_with is not None:
            raise self._fail_with
        found = self._results.get(sha256_hex(image))
        if found is not None:
            return found.model_copy(deep=True)
        return ExtractionResult(
            document_type="unknown", items=[], unreadable_parts=["the whole document"]
        )

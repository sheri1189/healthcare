import json
from functools import lru_cache
from typing import Any

from app.core.errors import ApiError
from app.services.samples import SAMPLES_DIR

INDEX_FILE = SAMPLES_DIR / "index.json"


@lru_cache
def sample_index() -> tuple[dict[str, Any], ...]:
    if not INDEX_FILE.is_file():
        return ()
    return tuple(json.loads(INDEX_FILE.read_text(encoding="utf-8")))


def read_sample(sample_id: str) -> bytes:
    for entry in sample_index():
        if entry["id"] == sample_id:
            data: bytes = (SAMPLES_DIR / entry["file"]).read_bytes()
            return data
    raise ApiError(404, "sample_not_found", "This sample does not exist")

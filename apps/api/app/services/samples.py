from functools import lru_cache
from pathlib import Path

from app.services.files import sha256_hex

SAMPLES_DIR = Path(__file__).resolve().parents[2] / "samples"
SAMPLE_SUFFIXES = {".png", ".jpg", ".jpeg", ".pdf"}


@lru_cache
def sample_hashes() -> frozenset[str]:
    if not SAMPLES_DIR.is_dir():
        return frozenset()
    return frozenset(
        sha256_hex(path.read_bytes())
        for path in SAMPLES_DIR.iterdir()
        if path.suffix.lower() in SAMPLE_SUFFIXES
    )

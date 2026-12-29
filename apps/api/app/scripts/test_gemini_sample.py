import argparse
import asyncio
import sys
from pathlib import Path

from app.ai.gemini import GeminiExtractor, safe_error_message
from app.core.config import get_settings

SAMPLES_DIR = Path(__file__).resolve().parents[2] / "samples"


async def run(sample: Path, data: bytes) -> int:
    settings = get_settings()
    key = settings.gemini_api_key.get_secret_value()
    if not key or not settings.gemini_model:
        print("Set GEMINI_API_KEY and GEMINI_MODEL in apps/api/.env first")
        return 2
    if sample.parent.resolve() != SAMPLES_DIR.resolve():
        print(f"Only bundled synthetic samples in {SAMPLES_DIR} may be tested")
        return 2
    mime = "image/png" if sample.suffix.lower() == ".png" else "image/jpeg"
    extractor = GeminiExtractor(key, settings.gemini_model)
    try:
        result = await extractor.extract(data, mime)
    except Exception as error:
        print(f"Gemini call failed: {type(error).__name__} {safe_error_message(error)}")
        return 1
    print(f"model {settings.gemini_model} document_type {result.document_type}")
    print(f"items {len(result.items)} unreadable_parts {len(result.unreadable_parts)}")
    for item in result.items:
        print(f"item name={item.name} strength={item.strength} frequency={item.frequency}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Test Gemini once with a bundled sample")
    parser.add_argument(
        "sample", nargs="?", type=Path, default=SAMPLES_DIR / "sample_prescription_1.png"
    )
    args = parser.parse_args()
    return asyncio.run(run(args.sample, args.sample.read_bytes()))


if __name__ == "__main__":
    sys.exit(main())

import argparse
import sys
from pathlib import Path

from app.core.config import get_settings
from app.core.errors import ApiError
from app.services.blur import blur_score


def main() -> int:
    parser = argparse.ArgumentParser(description="Score prescription photos for blur")
    parser.add_argument("images", nargs="+", type=Path)
    parser.add_argument("--threshold", type=float, default=None)
    args = parser.parse_args()
    threshold = args.threshold if args.threshold is not None else get_settings().blur_threshold
    print(f"threshold {threshold:g}")
    failed = False
    for path in args.images:
        try:
            score = blur_score(path.read_bytes())
        except (OSError, ApiError):
            print(f"{path} unreadable")
            failed = True
            continue
        verdict = "pass" if score >= threshold else "reject"
        print(f"{path} score {score:.1f} {verdict}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())

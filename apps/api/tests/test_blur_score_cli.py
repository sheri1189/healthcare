from pathlib import Path

import pytest
from PIL import Image, ImageDraw

from app.scripts.blur_score import main


def make_image(path: Path) -> None:
    image = Image.new("RGB", (800, 600), "white")
    draw = ImageDraw.Draw(image)
    for y in range(40, 560, 40):
        draw.text((40, y), "Samplecillin 500 mg twice a day 5 days", fill="black")
    image.save(path, format="PNG")


def test_blur_score_cli_prints_score_and_verdict(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    image = tmp_path / "sharp.png"
    make_image(image)
    monkeypatch.setattr("sys.argv", ["blur_score", "--threshold", "100", str(image)])
    assert main() == 0
    output = capsys.readouterr().out
    assert "threshold 100" in output
    assert "score" in output
    assert "pass" in output


def test_blur_score_cli_reports_unreadable(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    broken = tmp_path / "broken.png"
    broken.write_bytes(b"not an image")
    monkeypatch.setattr("sys.argv", ["blur_score", str(broken)])
    assert main() == 1
    assert "unreadable" in capsys.readouterr().out

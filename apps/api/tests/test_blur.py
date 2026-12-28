import io

import pytest
from PIL import Image, ImageDraw, ImageFilter

from app.core.config import Settings
from app.core.errors import ApiError
from app.services.blur import blur_score, ensure_sharp
from app.services.samples import SAMPLES_DIR


def prescription_image(blur_radius: float = 0) -> bytes:
    image = Image.new("RGB", (800, 600), "white")
    draw = ImageDraw.Draw(image)
    for y in range(40, 560, 40):
        draw.text((40, y), "Samplecillin 500 mg twice a day 5 days", fill="black")
        draw.line([(40, y + 24), (760, y + 24)], fill="black", width=2)
    if blur_radius:
        image = image.filter(ImageFilter.GaussianBlur(blur_radius))
    output = io.BytesIO()
    image.save(output, format="PNG")
    return output.getvalue()


def test_sharp_image_scores_above_default_threshold() -> None:
    assert blur_score(prescription_image()) > Settings().blur_threshold


def test_blurry_image_scores_below_default_threshold() -> None:
    assert blur_score(prescription_image(blur_radius=3)) < Settings().blur_threshold


def test_ensure_sharp_rejects_blurry_and_accepts_sharp() -> None:
    ensure_sharp(prescription_image(), Settings().blur_threshold)
    with pytest.raises(ApiError) as caught:
        ensure_sharp(prescription_image(blur_radius=3), Settings().blur_threshold)
    assert caught.value.status_code == 422
    assert caught.value.code == "blurry_image"


def test_threshold_comes_from_config() -> None:
    assert Settings(blur_threshold=0).blur_threshold == 0
    ensure_sharp(prescription_image(blur_radius=3), 0)
    with pytest.raises(ApiError):
        ensure_sharp(prescription_image(), 1_000_000)


def test_bundled_samples_are_not_rejected() -> None:
    samples = sorted(SAMPLES_DIR.glob("*.png"))
    assert len(samples) == 3
    for sample in samples:
        data = sample.read_bytes()
        assert blur_score(data) > Settings().blur_threshold
        ensure_sharp(data, Settings().blur_threshold)

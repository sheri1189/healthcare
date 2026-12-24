import io

import pytest
from PIL import Image

from app.core.errors import ApiError
from app.services.files import MAX_UPLOAD_BYTES, clean_upload, sniff_mime


def make_jpeg_with_exif() -> bytes:
    image = Image.new("RGB", (40, 30), "white")
    exif = Image.Exif()
    exif[0x010F] = "Fictional Camera Maker"
    exif[0x8825] = {1: "N", 2: (31.0, 33.0, 0.0)}
    output = io.BytesIO()
    image.save(output, format="JPEG", exif=exif)
    return output.getvalue()


def make_png() -> bytes:
    output = io.BytesIO()
    Image.new("RGB", (20, 20), "red").save(output, format="PNG")
    return output.getvalue()


def test_sniff_detects_supported_types() -> None:
    assert sniff_mime(make_jpeg_with_exif()) == "image/jpeg"
    assert sniff_mime(make_png()) == "image/png"
    assert sniff_mime(b"%PDF-1.7 rest") == "application/pdf"
    assert sniff_mime(b"GIF89a") is None
    assert sniff_mime(b"MZ executable") is None


def test_jpeg_metadata_is_stripped() -> None:
    original = make_jpeg_with_exif()
    assert len(Image.open(io.BytesIO(original)).getexif()) > 0
    cleaned = clean_upload(original)
    assert cleaned.mime == "image/jpeg"
    assert cleaned.extension == "jpg"
    assert len(Image.open(io.BytesIO(cleaned.data)).getexif()) == 0
    assert len(cleaned.sha256) == 64


def test_png_is_reencoded() -> None:
    cleaned = clean_upload(make_png())
    assert cleaned.mime == "image/png"
    assert cleaned.extension == "png"


def test_pdf_is_kept_as_is() -> None:
    data = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"
    cleaned = clean_upload(data)
    assert cleaned.data == data
    assert cleaned.extension == "pdf"


@pytest.mark.parametrize(
    ("data", "status", "code"),
    [
        (b"", 422, "invalid_file"),
        (b"GIF89a" + b"0" * 20, 415, "unsupported_type"),
        (b"\x89PNG\r\n\x1a\n" + b"broken", 422, "invalid_file"),
        (b"\xff\xd8\xff" + b"broken", 422, "invalid_file"),
        (b"%PDF-" + b"0" * MAX_UPLOAD_BYTES, 413, "file_too_large"),
    ],
)
def test_bad_files_are_rejected(data: bytes, status: int, code: str) -> None:
    with pytest.raises(ApiError) as caught:
        clean_upload(data)
    assert caught.value.status_code == status
    assert caught.value.code == code

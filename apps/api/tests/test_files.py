import io

import pytest
from PIL import Image
from pypdf import PdfReader, PdfWriter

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


def make_pdf(title: str = "Fictional Report", encrypt: bool = False) -> bytes:
    writer = PdfWriter()
    writer.add_blank_page(200, 200)
    writer.add_blank_page(200, 200)
    writer.add_metadata({"/Title": title, "/Author": "Fictional Author", "/Subject": "Private"})
    if encrypt:
        writer.encrypt("fictional-password")
    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()


def test_pdf_metadata_is_stripped_and_pages_kept() -> None:
    cleaned = clean_upload(make_pdf())
    assert cleaned.mime == "application/pdf"
    assert cleaned.extension == "pdf"
    reader = PdfReader(io.BytesIO(cleaned.data))
    assert len(reader.pages) == 2
    assert not reader.metadata
    assert b"Fictional Report" not in cleaned.data
    assert b"Fictional Author" not in cleaned.data


def test_corrupt_pdf_is_rejected() -> None:
    with pytest.raises(ApiError) as caught:
        clean_upload(b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF")
    assert caught.value.code == "invalid_file"


def test_encrypted_pdf_is_rejected() -> None:
    with pytest.raises(ApiError) as caught:
        clean_upload(make_pdf(encrypt=True))
    assert caught.value.code == "invalid_file"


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

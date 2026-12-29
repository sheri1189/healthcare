import hashlib
import io
from dataclasses import dataclass

from PIL import Image, ImageOps, UnidentifiedImageError
from pypdf import PdfReader, PdfWriter
from pypdf.errors import PyPdfError

from app.core.errors import ApiError

MAX_UPLOAD_BYTES = 8 * 1024 * 1024
MAX_IMAGE_PIXELS = 50_000_000
JPEG_QUALITY = 90

Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS


@dataclass(frozen=True)
class CleanFile:
    data: bytes
    mime: str
    extension: str
    sha256: str


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sniff_mime(data: bytes) -> str | None:
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"%PDF-"):
        return "application/pdf"
    return None


def _reencode(data: bytes, mime: str) -> bytes:
    try:
        with Image.open(io.BytesIO(data)) as source:
            source.load()
            image = ImageOps.exif_transpose(source)
            output = io.BytesIO()
            if mime == "image/jpeg":
                image.convert("RGB").save(
                    output, format="JPEG", quality=JPEG_QUALITY, optimize=True
                )
            else:
                image.save(output, format="PNG", optimize=True)
            return output.getvalue()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError) as error:
        raise ApiError(422, "invalid_file", "This file could not be read as an image") from error


def _strip_pdf_metadata(data: bytes) -> bytes:
    try:
        reader = PdfReader(io.BytesIO(data), strict=True)
        if reader.is_encrypted:
            raise ApiError(422, "invalid_file", "Encrypted PDF files are not accepted")
        if len(reader.pages) == 0:
            raise ApiError(422, "invalid_file", "This PDF has no pages")
        writer = PdfWriter()
        for page in reader.pages:
            writer.add_page(page)
        if writer._info is not None:
            writer._info.clear()
        root = writer.root_object
        if "/Metadata" in root:
            del root["/Metadata"]
        output = io.BytesIO()
        writer.write(output)
        return output.getvalue()
    except ApiError:
        raise
    except (PyPdfError, OSError, ValueError, KeyError) as error:
        raise ApiError(422, "invalid_file", "This PDF could not be read") from error


def clean_upload(data: bytes) -> CleanFile:
    if not data:
        raise ApiError(422, "invalid_file", "The file is empty")
    if len(data) > MAX_UPLOAD_BYTES:
        raise ApiError(413, "file_too_large", "Files can be at most 8 MB")
    mime = sniff_mime(data)
    if mime is None:
        raise ApiError(415, "unsupported_type", "Only JPG, PNG and PDF files are accepted")
    cleaned = _strip_pdf_metadata(data) if mime == "application/pdf" else _reencode(data, mime)
    extension = {"image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf"}[mime]
    return CleanFile(cleaned, mime, extension, sha256_hex(cleaned))

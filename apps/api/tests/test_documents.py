import io
from uuid import UUID, uuid4

from httpx import AsyncClient, Response
from PIL import Image, ImageDraw, ImageFilter
from pypdf import PdfWriter
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.core.ratelimit import upload_limiter
from app.models.audit import AuditLog
from app.services.samples import SAMPLES_DIR
from tests.conftest import MemoryFileStore, TokenFactory, bearer

ONBOARD = {"age_confirmed": True, "role": "patient", "language": "en", "theme": "system"}


def png_bytes(color: str = "blue", blur_radius: float = 0) -> bytes:
    image = Image.new("RGB", (800, 600), "white")
    draw = ImageDraw.Draw(image)
    for y in range(40, 560, 40):
        draw.text((40, y), "Samplecillin 500 mg twice a day 5 days", fill=color)
        draw.line([(40, y + 24), (760, y + 24)], fill=color, width=2)
    if blur_radius:
        image = image.filter(ImageFilter.GaussianBlur(blur_radius))
    output = io.BytesIO()
    image.save(output, format="PNG")
    return output.getvalue()


def pdf_bytes() -> bytes:
    writer = PdfWriter()
    writer.add_blank_page(200, 200)
    writer.add_metadata({"/Title": "Fictional", "/Author": "Fictional Author"})
    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()


async def onboard(
    client: AsyncClient, make_token: TokenFactory, user: UUID, consent: bool = True
) -> tuple[dict[str, str], str]:
    headers = bearer(make_token(user, email=f"{user.hex[:6]}@example.test"))
    await client.post("/api/v1/me/onboard", json=ONBOARD, headers=headers)
    profiles = await client.get("/api/v1/profiles", headers=headers)
    profile_id = profiles.json()["items"][0]["id"]
    if consent:
        await client.post("/api/v1/consents", json={"type": "upload_documents"}, headers=headers)
    return headers, profile_id


async def upload(
    client: AsyncClient,
    headers: dict[str, str],
    profile_id: str,
    data: bytes,
    name: str = "scan.png",
    mime: str = "image/png",
    doc_type: str = "prescription",
) -> Response:
    return await client.post(
        "/api/v1/documents",
        headers=headers,
        data={"profile_id": profile_id, "type": doc_type, "taken_on": "2026-03-01"},
        files={"file": (name, data, mime)},
    )


async def test_requires_authentication(client: AsyncClient) -> None:
    response = await client.get(f"/api/v1/documents?profile_id={uuid4()}")
    assert response.status_code == 401


async def test_upload_without_consent_is_refused(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, file_store: MemoryFileStore
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a, consent=False)
    response = await upload(client, headers, profile_id, png_bytes())
    assert response.status_code == 403
    assert response.json()["code"] == "consent_required"
    assert file_store.files == {}


async def test_upload_list_read_delete(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, file_store: MemoryFileStore
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    created = await upload(client, headers, profile_id, png_bytes())
    assert created.status_code == 201
    document = created.json()
    assert document["mime"] == "image/png"
    assert document["is_sample"] is False
    assert document["taken_on"] == "2026-03-01"
    assert len(file_store.files) == 1

    listing = await client.get(f"/api/v1/documents?profile_id={profile_id}", headers=headers)
    assert listing.json()["total"] == 1

    detail = await client.get(f"/api/v1/documents/{document['id']}", headers=headers)
    assert detail.status_code == 200
    assert detail.json()["url"].startswith("memory://")
    assert detail.json()["url_expires_in"] == 300

    deleted = await client.delete(f"/api/v1/documents/{document['id']}", headers=headers)
    assert deleted.status_code == 204
    assert file_store.files == {}
    assert (
        await client.get(f"/api/v1/documents/{document['id']}", headers=headers)
    ).status_code == 404
    listing = await client.get(f"/api/v1/documents?profile_id={profile_id}", headers=headers)
    assert listing.json()["total"] == 0


async def test_other_user_cannot_access_documents(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    headers_a, profile_a = await onboard(client, make_token, user_a)
    headers_b, profile_b = await onboard(client, make_token, user_b)
    created = await upload(client, headers_a, profile_a, png_bytes())
    document_id = created.json()["id"]

    assert (
        await client.get(f"/api/v1/documents?profile_id={profile_a}", headers=headers_b)
    ).status_code == 404
    assert (
        await client.get(f"/api/v1/documents/{document_id}", headers=headers_b)
    ).status_code == 404
    assert (
        await client.delete(f"/api/v1/documents/{document_id}", headers=headers_b)
    ).status_code == 404
    denied = await upload(client, headers_b, profile_a, png_bytes())
    assert denied.status_code == 404
    own = await client.get(f"/api/v1/documents?profile_id={profile_b}", headers=headers_b)
    assert own.json()["total"] == 0
    assert (
        await client.get(f"/api/v1/documents/{document_id}", headers=headers_a)
    ).status_code == 200


async def test_invalid_files_are_rejected(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, file_store: MemoryFileStore
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    gif = await upload(client, headers, profile_id, b"GIF89a" + b"0" * 30, "a.gif", "image/gif")
    assert gif.status_code == 415
    liar = await upload(client, headers, profile_id, b"MZ" + b"0" * 30, "a.png", "image/png")
    assert liar.status_code == 415
    big = await upload(
        client, headers, profile_id, b"%PDF-" + b"0" * (8 * 1024 * 1024), "a.pdf", "application/pdf"
    )
    assert big.status_code == 413
    assert file_store.files == {}


async def test_unknown_document_type_is_rejected(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    response = await upload(client, headers, profile_id, png_bytes(), doc_type="selfie")
    assert response.status_code == 422


async def test_bundled_sample_is_marked_as_sample(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    sample = next(SAMPLES_DIR.glob("*.png")).read_bytes()
    response = await upload(client, headers, profile_id, sample, "sample.png")
    assert response.status_code == 201
    assert response.json()["is_sample"] is True


async def test_upload_rate_limit(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    for _ in range(20):
        upload_limiter.check(user_a)
    response = await upload(client, headers, profile_id, png_bytes())
    assert response.status_code == 429
    assert response.json()["code"] == "upload_rate_limited"


async def test_document_access_is_audited(
    client: AsyncClient,
    make_token: TokenFactory,
    session_factory: async_sessionmaker[AsyncSession],
    user_a: UUID,
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    created = await upload(client, headers, profile_id, png_bytes())
    document_id = UUID(created.json()["id"])
    await client.get(f"/api/v1/documents/{document_id}", headers=headers)
    async with session_factory() as session:
        rows = (
            (await session.execute(select(AuditLog).where(AuditLog.entity_id == document_id)))
            .scalars()
            .all()
        )
    assert {"document.upload", "document.read"} <= {row.action for row in rows}


async def test_blurry_prescription_is_rejected_before_storage(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, file_store: MemoryFileStore
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    response = await upload(client, headers, profile_id, png_bytes(blur_radius=3))
    assert response.status_code == 422
    assert response.json()["code"] == "blurry_image"
    assert file_store.files == {}
    listing = await client.get(f"/api/v1/documents?profile_id={profile_id}", headers=headers)
    assert listing.json()["total"] == 0


async def test_blur_check_only_applies_to_prescription_images(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, file_store: MemoryFileStore
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    blurry = png_bytes(blur_radius=3)
    for doc_type in ("lab", "radiograph", "other"):
        response = await upload(client, headers, profile_id, blurry, doc_type=doc_type)
        assert response.status_code == 201
    pdf = await upload(
        client,
        headers,
        profile_id,
        pdf_bytes(),
        "prescription.pdf",
        "application/pdf",
    )
    assert pdf.status_code == 201
    assert len(file_store.files) == 4


async def test_sharp_prescription_and_bundled_samples_are_accepted(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    sharp = await upload(client, headers, profile_id, png_bytes())
    assert sharp.status_code == 201
    for sample in sorted(SAMPLES_DIR.glob("*.png")):
        response = await upload(client, headers, profile_id, sample.read_bytes(), sample.name)
        assert response.status_code == 201
        assert response.json()["is_sample"] is True


async def test_documents_search_by_type_text(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    assert (await upload(client, headers, profile_id, png_bytes())).status_code == 201
    assert (
        await upload(client, headers, profile_id, png_bytes(), doc_type="lab")
    ).status_code == 201
    found = await client.get(f"/api/v1/documents?profile_id={profile_id}&q=LAB", headers=headers)
    assert found.json()["total"] == 1
    assert found.json()["items"][0]["type"] == "lab"
    none = await client.get(f"/api/v1/documents?profile_id={profile_id}&q=zzz", headers=headers)
    assert none.json()["total"] == 0

import logging
from datetime import UTC, date, datetime
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, Query, Request, Response, UploadFile
from sqlalchemy import delete, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.core.ratelimit import upload_limiter
from app.models.consent import Consent
from app.models.document import Document
from app.models.extraction import Extraction
from app.models.job import Job
from app.models.user import User
from app.schemas.common import Page
from app.schemas.document import DocumentDetail, DocumentResponse, DocumentType
from app.services.audit import record_audit
from app.services.blur import ensure_sharp
from app.services.files import MAX_UPLOAD_BYTES, clean_upload, sha256_hex
from app.services.profiles import get_owned_profile
from app.services.samples import sample_hashes
from app.services.storage import SIGNED_URL_SECONDS, FileStore, get_file_store

logger = logging.getLogger("shifora.documents")

router = APIRouter(prefix="/documents", tags=["documents"])


async def _require_upload_consent(session: AsyncSession, user_id: UUID) -> None:
    found = (
        await session.execute(
            select(Consent.id).where(
                Consent.user_id == user_id,
                Consent.type == "upload_documents",
                Consent.revoked_at.is_(None),
            )
        )
    ).first()
    if found is None:
        raise ApiError(
            403,
            "consent_required",
            "Allow document uploads in Privacy and consents before uploading",
        )


async def _get_owned_document(session: AsyncSession, user_id: UUID, document_id: UUID) -> Document:
    document = await session.get(Document, document_id)
    if document is None or document.deleted_at is not None:
        raise ApiError(404, "document_not_found", "This document does not exist")
    await get_owned_profile(session, user_id, document.profile_id)
    return document


@router.get("", response_model=Page[DocumentResponse])
async def list_documents(
    request: Request,
    profile_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    type: DocumentType | None = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> Page[DocumentResponse]:
    await get_owned_profile(session, user.id, profile_id)
    condition = [Document.profile_id == profile_id, Document.deleted_at.is_(None)]
    if type is not None:
        condition.append(Document.type == type)
    if q:
        pattern = f"%{q.strip()}%"
        condition.append(or_(Document.type.ilike(pattern), Document.mime.ilike(pattern)))
    count = select(func.count()).select_from(Document).where(*condition)
    total = (await session.execute(count)).scalar_one()
    rows = await session.execute(
        select(Document)
        .where(*condition)
        .order_by(Document.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
    )
    record_audit(session, request, user.id, "document.list", "profile", profile_id)
    await session.commit()
    return Page[DocumentResponse](
        items=[DocumentResponse.model_validate(row) for row in rows.scalars()],
        total=total,
        page=page,
        limit=limit,
    )


@router.post("", response_model=DocumentResponse, status_code=201)
async def upload_document(
    request: Request,
    file: Annotated[UploadFile, File()],
    profile_id: Annotated[UUID, Form()],
    type: Annotated[DocumentType, Form()],
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    store: Annotated[FileStore, Depends(get_file_store)],
    taken_on: Annotated[date | None, Form()] = None,
) -> DocumentResponse:
    upload_limiter.check(user.id)
    await get_owned_profile(session, user.id, profile_id)
    await _require_upload_consent(session, user.id)
    raw = await file.read(MAX_UPLOAD_BYTES + 1)
    original_hash = sha256_hex(raw)
    cleaned = clean_upload(raw)
    if type == "prescription" and cleaned.mime in ("image/jpeg", "image/png"):
        ensure_sharp(cleaned.data, get_settings().blur_threshold)
    document_id = uuid4()
    path = f"{user.id}/{profile_id}/{document_id}.{cleaned.extension}"
    await store.put(path, cleaned.data, cleaned.mime)
    document = Document(
        id=document_id,
        profile_id=profile_id,
        type=type,
        file_path=path,
        file_hash=cleaned.sha256,
        mime=cleaned.mime,
        size=len(cleaned.data),
        taken_on=taken_on,
        is_sample=original_hash in sample_hashes() or cleaned.sha256 in sample_hashes(),
    )
    session.add(document)
    try:
        await session.flush()
        record_audit(session, request, user.id, "document.upload", "document", document.id)
        await session.commit()
    except Exception:
        await session.rollback()
        await store.remove(path)
        raise
    await session.refresh(document)
    return DocumentResponse.model_validate(document)


@router.get("/{document_id}", response_model=DocumentDetail)
async def read_document(
    document_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    store: Annotated[FileStore, Depends(get_file_store)],
) -> DocumentDetail:
    document = await _get_owned_document(session, user.id, document_id)
    url = await store.signed_url(document.file_path, SIGNED_URL_SECONDS)
    record_audit(session, request, user.id, "document.read", "document", document.id)
    await session.commit()
    base = DocumentResponse.model_validate(document)
    return DocumentDetail(**base.model_dump(), url=url, url_expires_in=SIGNED_URL_SECONDS)


@router.delete("/{document_id}", status_code=204)
async def delete_document(
    document_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    store: Annotated[FileStore, Depends(get_file_store)],
) -> Response:
    document = await _get_owned_document(session, user.id, document_id)
    extraction_ids = {
        str(value)
        for value in (
            await session.execute(
                select(Extraction.id).where(Extraction.document_id == document.id)
            )
        )
        .scalars()
        .all()
    }
    if extraction_ids:
        jobs = (await session.execute(select(Job))).scalars().all()
        for job in jobs:
            if str(job.payload.get("extraction_id")) in extraction_ids:
                await session.delete(job)
        await session.flush()
        await session.execute(delete(Extraction).where(Extraction.document_id == document.id))
    document.deleted_at = datetime.now(UTC)
    record_audit(session, request, user.id, "document.delete", "document", document.id)
    await session.commit()
    try:
        await store.remove(document.file_path)
    except Exception:
        logger.warning("storage removal failed for document %s", document.id)
    return Response(status_code=204)

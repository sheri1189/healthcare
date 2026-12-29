from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.base import DocumentExtractor
from app.ai.factory import get_extractor
from app.core.config import Settings, get_settings
from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.core.ratelimit import upload_limiter
from app.models.document import Document
from app.models.user import User
from app.schemas.document import DocumentResponse
from app.schemas.extraction import ExtractionResponse, SampleDocumentRequest, SampleResponse
from app.services.audit import record_audit
from app.services.extraction import latest_extraction, request_extraction, to_response
from app.services.files import clean_upload
from app.services.profiles import get_owned_profile
from app.services.sample_documents import read_sample, sample_index
from app.services.storage import FileStore, get_file_store

router = APIRouter(tags=["extractions"])


async def _owned_document(session: AsyncSession, user_id: UUID, document_id: UUID) -> Document:
    document = await session.get(Document, document_id)
    if document is None or document.deleted_at is not None:
        raise ApiError(404, "document_not_found", "This document does not exist")
    await get_owned_profile(session, user_id, document.profile_id)
    return document


@router.get("/samples", response_model=list[SampleResponse])
async def list_samples(_: Annotated[User, Depends(get_current_user)]) -> list[SampleResponse]:
    return [
        SampleResponse(id=item["id"], title=item["title"], description=item["description"])
        for item in sample_index()
    ]


@router.post("/documents/from-sample", response_model=DocumentResponse, status_code=201)
async def create_from_sample(
    body: SampleDocumentRequest,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    store: Annotated[FileStore, Depends(get_file_store)],
) -> DocumentResponse:
    upload_limiter.check(user.id)
    await get_owned_profile(session, user.id, body.profile_id)
    cleaned = clean_upload(read_sample(body.sample_id))
    document_id = uuid4()
    path = f"{user.id}/{body.profile_id}/{document_id}.{cleaned.extension}"
    await store.put(path, cleaned.data, cleaned.mime)
    document = Document(
        id=document_id,
        profile_id=body.profile_id,
        type="prescription",
        file_path=path,
        file_hash=cleaned.sha256,
        mime=cleaned.mime,
        size=len(cleaned.data),
        is_sample=True,
    )
    session.add(document)
    try:
        await session.flush()
        record_audit(session, request, user.id, "document.sample", "document", document.id)
        await session.commit()
    except Exception:
        await session.rollback()
        await store.remove(path)
        raise
    await session.refresh(document)
    return DocumentResponse.model_validate(document)


@router.post("/documents/{document_id}/extract", response_model=ExtractionResponse, status_code=202)
async def extract_document(
    document_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    settings: Annotated[Settings, Depends(get_settings)],
    extractor: Annotated[DocumentExtractor, Depends(get_extractor)],
) -> ExtractionResponse:
    upload_limiter.check(user.id)
    document = await _owned_document(session, user.id, document_id)
    extraction = await request_extraction(session, settings, extractor, user.id, document)
    record_audit(session, request, user.id, "document.extract", "document", document.id)
    await session.commit()
    await session.refresh(extraction)
    return to_response(extraction)


@router.get("/documents/{document_id}/extraction", response_model=ExtractionResponse)
async def read_extraction(
    document_id: UUID,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> ExtractionResponse:
    document = await _owned_document(session, user.id, document_id)
    extraction = await latest_extraction(session, document.id)
    if extraction is None:
        raise ApiError(404, "extraction_not_found", "This document has not been read yet")
    record_audit(session, request, user.id, "document.extraction_read", "document", document.id)
    await session.commit()
    return to_response(extraction)

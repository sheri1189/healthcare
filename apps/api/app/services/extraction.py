from datetime import UTC, datetime, time, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.base import DocumentExtractor
from app.ai.guard import ensure_ai_allowed
from app.ai.types import ExtractionResult
from app.core.config import Settings
from app.core.errors import ApiError
from app.models.consent import Consent
from app.models.document import Document
from app.models.extraction import Extraction
from app.models.job import Job
from app.schemas.extraction import ExtractionResponse
from app.services.dosing import KARACHI, local_to_utc

EXTRACT_JOB = "extract_document"
EXTRACTABLE_MIMES = ("image/png", "image/jpeg", "application/pdf")


def to_response(extraction: Extraction) -> ExtractionResponse:
    result = (
        ExtractionResult.model_validate(extraction.result_json)
        if extraction.result_json is not None
        else None
    )
    return ExtractionResponse(
        id=extraction.id,
        document_id=extraction.document_id,
        status=extraction.status,
        cached=extraction.cached,
        provider=extraction.provider,
        result=result,
        error=extraction.error,
        created_at=extraction.created_at,
    )


async def require_ai_consent(session: AsyncSession, user_id: UUID) -> None:
    found = (
        await session.execute(
            select(Consent.id).where(
                Consent.user_id == user_id,
                Consent.type == "ai_extraction",
                Consent.revoked_at.is_(None),
            )
        )
    ).first()
    if found is None:
        raise ApiError(
            403,
            "consent_required",
            "Allow reading documents with AI in Privacy and consents first",
        )


def karachi_day_start(now: datetime) -> datetime:
    local_day = now.astimezone(KARACHI).date()
    return local_to_utc(local_day, time(0, 0))


async def requests_today(session: AsyncSession, user_id: UUID, now: datetime) -> int:
    start = karachi_day_start(now)
    return (
        await session.execute(
            select(func.count())
            .select_from(Extraction)
            .where(
                Extraction.user_id == user_id,
                Extraction.cached.is_(False),
                Extraction.created_at >= start,
            )
        )
    ).scalar_one()


async def latest_extraction(session: AsyncSession, document_id: UUID) -> Extraction | None:
    return (
        await session.execute(
            select(Extraction)
            .where(Extraction.document_id == document_id)
            .order_by(Extraction.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()


async def request_extraction(
    session: AsyncSession,
    settings: Settings,
    extractor: DocumentExtractor,
    user_id: UUID,
    document: Document,
    now: datetime | None = None,
) -> Extraction:
    moment = now or datetime.now(UTC)
    ensure_ai_allowed(settings, document)
    await require_ai_consent(session, user_id)
    if document.mime not in EXTRACTABLE_MIMES:
        raise ApiError(415, "unsupported_document", "This file type cannot be read")
    existing = await latest_extraction(session, document.id)
    if existing is not None and existing.status in ("pending", "done"):
        return existing
    cached_source = (
        await session.execute(
            select(Extraction)
            .where(
                Extraction.user_id == user_id,
                Extraction.file_hash == document.file_hash,
                Extraction.provider == extractor.provider,
                Extraction.model == extractor.model,
                Extraction.status == "done",
                Extraction.result_json.is_not(None),
            )
            .order_by(Extraction.created_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if cached_source is not None:
        copy = Extraction(
            document_id=document.id,
            user_id=user_id,
            file_hash=document.file_hash,
            provider=cached_source.provider,
            model=cached_source.model,
            status="done",
            cached=True,
            result_json=cached_source.result_json,
        )
        session.add(copy)
        await session.flush()
        return copy
    used = await requests_today(session, user_id, moment)
    if used >= settings.ai_daily_cap_per_user:
        raise ApiError(
            429,
            "ai_daily_cap",
            "You reached today's limit for reading documents. Enter the medicines by hand "
            "or try again tomorrow",
        )
    extraction = Extraction(
        document_id=document.id,
        user_id=user_id,
        file_hash=document.file_hash,
        provider=extractor.provider,
        model=extractor.model,
        status="pending",
        cached=False,
    )
    session.add(extraction)
    await session.flush()
    session.add(Job(type=EXTRACT_JOB, payload={"extraction_id": str(extraction.id)}, run_at=moment))
    await session.flush()
    return extraction


def backoff_seconds(attempts: int, retry_after: float | None) -> float:
    base = 15.0 * (2 ** max(attempts - 1, 0))
    return min(max(base, retry_after or 0.0), float(timedelta(minutes=30).total_seconds()))

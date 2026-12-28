import logging
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.ai.base import DocumentExtractor, ExtractorError, ExtractorRateLimited
from app.ai.guard import ensure_ai_allowed
from app.core.config import get_settings
from app.core.errors import ApiError
from app.models.document import Document
from app.models.extraction import Extraction
from app.models.job import Job
from app.services.extraction import EXTRACT_JOB, backoff_seconds, require_ai_consent
from app.services.storage import FileStore

logger = logging.getLogger("shifora.jobs")

BATCH = 5
LEASE = timedelta(minutes=10)


async def _run_extraction(
    session: AsyncSession, job: Job, extractor: DocumentExtractor, store: FileStore
) -> None:
    extraction = await session.get(Extraction, UUID(str(job.payload["extraction_id"])))
    if extraction is None:
        job.status = "failed"
        job.last_error = "extraction_missing"
        return
    document = await session.get(Document, extraction.document_id)
    if document is None or document.deleted_at is not None:
        extraction.status = "failed"
        extraction.error = "document_missing"
        job.status = "failed"
        job.last_error = "document_missing"
        return
    try:
        ensure_ai_allowed(get_settings(), document)
        await require_ai_consent(session, extraction.user_id)
    except ApiError as error:
        extraction.status = "failed"
        extraction.error = error.code
        job.status = "failed"
        job.last_error = error.code
        return
    image = await store.get(document.file_path)
    result = await extractor.extract(image, document.mime)
    extraction.result_json = result.model_dump(mode="json")
    extraction.status = "done"
    extraction.error = None
    job.status = "done"
    job.last_error = None


async def _reclaim_stuck(session: AsyncSession, moment: datetime, max_attempts: int) -> None:
    stuck = (
        (
            await session.execute(
                select(Job).where(
                    Job.status == "running",
                    Job.type == EXTRACT_JOB,
                    Job.updated_at < moment - LEASE,
                )
            )
        )
        .scalars()
        .all()
    )
    for job in stuck:
        if job.attempts < max_attempts:
            job.status = "pending"
            job.run_at = moment
            job.last_error = "job_lease_expired"
        else:
            job.status = "failed"
            job.last_error = "job_lease_expired"
            await _fail_extraction(session, job, "job_lease_expired")
    if stuck:
        await session.commit()


async def process_due_jobs(
    factory: async_sessionmaker[AsyncSession],
    extractor_for: Callable[[], DocumentExtractor],
    store: FileStore,
    now: datetime | None = None,
) -> int:
    moment = now or datetime.now(UTC)
    max_attempts = get_settings().ai_max_attempts
    async with factory() as session:
        await _reclaim_stuck(session, moment, max_attempts)
        jobs = (
            (
                await session.execute(
                    select(Job)
                    .where(Job.status == "pending", Job.run_at <= moment, Job.type == EXTRACT_JOB)
                    .order_by(Job.run_at)
                    .limit(BATCH)
                    .with_for_update(skip_locked=True)
                )
            )
            .scalars()
            .all()
        )
        for job in jobs:
            job.status = "running"
            job.attempts += 1
        await session.commit()
        processed = 0
        for job in jobs:
            try:
                await _run_extraction(session, job, extractor_for(), store)
            except ExtractorError as error:
                await _handle_failure(session, job, error, moment, max_attempts)
            except Exception:
                logger.warning("job %s failed with an unexpected error", job.id)
                job.status = "failed"
                job.last_error = "unexpected"
                await _fail_extraction(session, job, "unexpected")
            await session.commit()
            processed += 1
        return processed


async def _fail_extraction(session: AsyncSession, job: Job, code: str) -> None:
    extraction = await session.get(Extraction, UUID(str(job.payload["extraction_id"])))
    if extraction is not None:
        extraction.status = "failed"
        extraction.error = code


async def _handle_failure(
    session: AsyncSession, job: Job, error: ExtractorError, now: datetime, max_attempts: int
) -> None:
    job.last_error = error.code
    if error.retryable and job.attempts < max_attempts:
        retry_after = error.retry_after if isinstance(error, ExtractorRateLimited) else None
        job.status = "pending"
        job.run_at = now + timedelta(seconds=backoff_seconds(job.attempts, retry_after))
        return
    job.status = "failed"
    await _fail_extraction(session, job, error.code)

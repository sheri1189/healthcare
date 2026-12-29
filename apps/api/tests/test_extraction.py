from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import pytest
from fastapi import FastAPI
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.ai.base import ExtractorInvalid, ExtractorRateLimited
from app.ai.factory import get_extractor
from app.ai.mock import MockExtractor
from app.core.config import get_settings
from app.models.extraction import Extraction
from app.models.job import Job
from app.workers.runner import process_due_jobs
from tests.conftest import MemoryFileStore, TokenFactory
from tests.test_documents import onboard, png_bytes, upload

SAMPLE_1 = "sample_prescription_1"
SAMPLE_2 = "sample_prescription_2"
SAMPLE_3 = "sample_prescription_3"


@pytest.fixture
def mock(application: FastAPI) -> MockExtractor:
    extractor = MockExtractor()
    application.dependency_overrides[get_extractor] = lambda: extractor
    return extractor


async def grant_ai(client: AsyncClient, headers: dict[str, str]) -> None:
    response = await client.post(
        "/api/v1/consents", json={"type": "ai_extraction"}, headers=headers
    )
    assert response.status_code in (200, 201)


async def read_extraction(
    client: AsyncClient, headers: dict[str, str], document_id: str
) -> dict[str, Any]:
    response = await client.get(f"/api/v1/documents/{document_id}/extraction", headers=headers)
    body: dict[str, Any] = response.json()
    return body


async def from_sample(
    client: AsyncClient, headers: dict[str, str], profile_id: str, sample: str = SAMPLE_1
) -> dict[str, str]:
    response = await client.post(
        "/api/v1/documents/from-sample",
        json={"profile_id": profile_id, "sample_id": sample},
        headers=headers,
    )
    assert response.status_code == 201, response.text
    body: dict[str, str] = response.json()
    return body


async def run_jobs(
    factory: async_sessionmaker[AsyncSession],
    extractor: MockExtractor,
    store: MemoryFileStore,
    now: datetime | None = None,
) -> int:
    return await process_due_jobs(factory, lambda: extractor, store, now)


async def test_requires_authentication(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/samples")).status_code == 401
    assert (
        await client.post("/api/v1/documents/00000000-0000-0000-0000-000000000000/extract")
    ).status_code == 401


async def test_lists_samples(client: AsyncClient, make_token: TokenFactory, user_a: UUID) -> None:
    headers, _ = await onboard(client, make_token, user_a)
    body = (await client.get("/api/v1/samples", headers=headers)).json()
    assert {item["id"] for item in body} == {SAMPLE_1, SAMPLE_2, SAMPLE_3}
    assert all("expected" not in item for item in body)


async def test_free_tier_blocks_user_uploads(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, mock: MockExtractor
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_ai(client, headers)
    document = (await upload(client, headers, profile_id, png_bytes("red"))).json()
    response = await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    assert response.status_code == 403
    assert response.json()["code"] == "ai_blocked_free_tier"
    assert mock.calls == 0


async def test_paid_tier_allows_uploads_after_consent(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    mock: MockExtractor,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("GEMINI_TIER", "paid")
    get_settings.cache_clear()
    headers, profile_id = await onboard(client, make_token, user_a)
    document = (await upload(client, headers, profile_id, png_bytes("red"))).json()
    refused = await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    assert refused.status_code == 403
    assert refused.json()["code"] == "consent_required"
    await grant_ai(client, headers)
    accepted = await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    assert accepted.status_code == 202


async def test_sample_extraction_end_to_end(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    mock: MockExtractor,
    session_factory: async_sessionmaker[AsyncSession],
    file_store: MemoryFileStore,
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    document = await from_sample(client, headers, profile_id, SAMPLE_1)
    refused = await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    assert refused.json()["code"] == "consent_required"
    await grant_ai(client, headers)
    started = await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    assert started.status_code == 202
    assert started.json()["status"] == "pending"
    again = await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    assert again.json()["id"] == started.json()["id"]
    assert await run_jobs(session_factory, mock, file_store) == 1
    done = (
        await client.get(f"/api/v1/documents/{document['id']}/extraction", headers=headers)
    ).json()
    assert done["status"] == "done"
    names = [item["name"] for item in done["result"]["items"]]
    assert names == ["Samplecillin", "Examplefen", "Demoprazole"]


async def test_unclear_fields_stay_null(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    mock: MockExtractor,
    session_factory: async_sessionmaker[AsyncSession],
    file_store: MemoryFileStore,
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_ai(client, headers)
    document = await from_sample(client, headers, profile_id, SAMPLE_3)
    await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    await run_jobs(session_factory, mock, file_store)
    done = (
        await client.get(f"/api/v1/documents/{document['id']}/extraction", headers=headers)
    ).json()
    first = done["result"]["items"][0]
    assert first["name"] is None
    assert first["strength"] == "250 mg"
    assert done["result"]["unreadable_parts"]


async def test_result_is_cached_by_file_hash(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    mock: MockExtractor,
    session_factory: async_sessionmaker[AsyncSession],
    file_store: MemoryFileStore,
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_ai(client, headers)
    first = await from_sample(client, headers, profile_id, SAMPLE_1)
    await client.post(f"/api/v1/documents/{first['id']}/extract", headers=headers)
    await run_jobs(session_factory, mock, file_store)
    second = await from_sample(client, headers, profile_id, SAMPLE_1)
    response = await client.post(f"/api/v1/documents/{second['id']}/extract", headers=headers)
    assert response.json()["status"] == "done"
    assert response.json()["cached"] is True
    assert mock.calls == 1


async def test_daily_cap(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    mock: MockExtractor,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("AI_DAILY_CAP_PER_USER", "1")
    get_settings.cache_clear()
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_ai(client, headers)
    one = await from_sample(client, headers, profile_id, SAMPLE_1)
    two = await from_sample(client, headers, profile_id, SAMPLE_2)
    assert (
        await client.post(f"/api/v1/documents/{one['id']}/extract", headers=headers)
    ).status_code == 202
    blocked = await client.post(f"/api/v1/documents/{two['id']}/extract", headers=headers)
    assert blocked.status_code == 429
    assert blocked.json()["code"] == "ai_daily_cap"


async def test_rate_limit_retries_with_backoff_then_fails(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    session_factory: async_sessionmaker[AsyncSession],
    file_store: MemoryFileStore,
    application: FastAPI,
) -> None:
    failing = MockExtractor(fail_with=ExtractorRateLimited())
    application.dependency_overrides[get_extractor] = lambda: failing
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_ai(client, headers)
    document = await from_sample(client, headers, profile_id)
    await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    clock = datetime.now(UTC)
    assert await run_jobs(session_factory, failing, file_store, clock) == 1
    async with session_factory() as session:
        job = (await session.execute(select(Job))).scalar_one()
        assert job.status == "pending"
        assert job.attempts == 1
        first_run = job.run_at.replace(tzinfo=UTC)
        assert first_run > clock
    assert await run_jobs(session_factory, failing, file_store, clock) == 0
    for _ in range(4):
        clock = clock + timedelta(hours=1)
        await run_jobs(session_factory, failing, file_store, clock)
    async with session_factory() as session:
        job = (await session.execute(select(Job))).scalar_one()
        extraction = (await session.execute(select(Extraction))).scalar_one()
        assert job.status == "failed"
        assert job.attempts == 5
        assert extraction.status == "failed"
        assert extraction.error == "rate_limited"
    body = (
        await client.get(f"/api/v1/documents/{document['id']}/extraction", headers=headers)
    ).json()
    assert body["status"] == "failed"
    assert body["result"] is None


async def test_invalid_response_fails_without_retry(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    session_factory: async_sessionmaker[AsyncSession],
    file_store: MemoryFileStore,
    application: FastAPI,
) -> None:
    failing = MockExtractor(fail_with=ExtractorInvalid())
    application.dependency_overrides[get_extractor] = lambda: failing
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_ai(client, headers)
    document = await from_sample(client, headers, profile_id)
    await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    await run_jobs(session_factory, failing, file_store)
    async with session_factory() as session:
        job = (await session.execute(select(Job))).scalar_one()
        assert job.status == "failed"
        assert job.attempts == 1


async def test_other_user_is_denied(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    user_b: UUID,
    mock: MockExtractor,
) -> None:
    headers_a, profile_a = await onboard(client, make_token, user_a)
    headers_b, profile_b = await onboard(client, make_token, user_b)
    await grant_ai(client, headers_b)
    document = await from_sample(client, headers_a, profile_a)
    extract = await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers_b)
    assert extract.status_code == 404
    read = await client.get(f"/api/v1/documents/{document['id']}/extraction", headers=headers_b)
    assert read.status_code == 404
    stolen = await client.post(
        "/api/v1/documents/from-sample",
        json={"profile_id": profile_a, "sample_id": SAMPLE_1},
        headers=headers_b,
    )
    assert stolen.status_code == 404
    assert profile_b != profile_a


async def test_confirmed_ai_prescription_is_unverified_and_linked(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    mock: MockExtractor,
    session_factory: async_sessionmaker[AsyncSession],
    file_store: MemoryFileStore,
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_ai(client, headers)
    document = await from_sample(client, headers, profile_id, SAMPLE_1)
    item = {
        "name": "Samplecillin",
        "strength": "500 mg",
        "frequency": "twice_daily",
        "times": ["08:00", "20:00"],
        "duration_days": 5,
        "confirmed_fields": [
            "name",
            "strength",
            "frequency",
            "timing",
            "duration_days",
            "times",
        ],
    }
    body = {
        "profile_id": profile_id,
        "document_id": document["id"],
        "confirmed": True,
        "items": [item],
    }
    early = await client.post("/api/v1/prescriptions", json=body, headers=headers)
    assert early.status_code == 409
    await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    await run_jobs(session_factory, mock, file_store)
    unconfirmed = await client.post(
        "/api/v1/prescriptions", json={**body, "confirmed": False}, headers=headers
    )
    assert unconfirmed.status_code == 422
    assert unconfirmed.json()["code"] == "confirmation_required"
    partial_item = {**item, "confirmed_fields": ["name", "frequency"]}
    partial = await client.post(
        "/api/v1/prescriptions", json={**body, "items": [partial_item]}, headers=headers
    )
    assert partial.status_code == 422
    assert partial.json()["code"] == "confirmation_required"
    created = await client.post("/api/v1/prescriptions", json=body, headers=headers)
    assert created.status_code == 201
    assert created.json()["source"] == "ai"
    assert created.json()["verification_status"] == "unverified"
    assert created.json()["is_sample"] is True
    assert created.json()["document_id"] == document["id"]
    assert created.json()["items"][0]["schedule"] is not None


async def test_ai_prescription_with_foreign_document_is_denied(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    user_b: UUID,
    mock: MockExtractor,
) -> None:
    headers_a, profile_a = await onboard(client, make_token, user_a)
    headers_b, profile_b = await onboard(client, make_token, user_b)
    document = await from_sample(client, headers_a, profile_a, SAMPLE_1)
    body = {
        "profile_id": profile_b,
        "document_id": document["id"],
        "confirmed": True,
        "items": [
            {
                "name": "Samplecillin",
                "frequency": "once_daily",
                "times": ["08:00"],
                "confirmed_fields": [
                    "name",
                    "strength",
                    "frequency",
                    "timing",
                    "duration_days",
                    "times",
                ],
            },
        ],
    }
    response = await client.post("/api/v1/prescriptions", json=body, headers=headers_b)
    assert response.status_code == 404


async def test_worker_rechecks_tier_before_extracting(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    mock: MockExtractor,
    session_factory: async_sessionmaker[AsyncSession],
    file_store: MemoryFileStore,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("GEMINI_TIER", "paid")
    get_settings.cache_clear()
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_ai(client, headers)
    document = (await upload(client, headers, profile_id, png_bytes("red"))).json()
    assert (
        await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    ).status_code == 202
    monkeypatch.setenv("GEMINI_TIER", "free")
    get_settings.cache_clear()
    assert await run_jobs(session_factory, mock, file_store) == 1
    assert mock.calls == 0
    async with session_factory() as session:
        job = (await session.execute(select(Job))).scalar_one()
        extraction = (await session.execute(select(Extraction))).scalar_one()
        assert job.status == "failed"
        assert job.last_error == "ai_blocked_free_tier"
        assert extraction.status == "failed"
        assert extraction.error == "ai_blocked_free_tier"


async def test_worker_rechecks_consent_before_extracting(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    mock: MockExtractor,
    session_factory: async_sessionmaker[AsyncSession],
    file_store: MemoryFileStore,
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_ai(client, headers)
    document = await from_sample(client, headers, profile_id)
    await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    consents = (await client.get("/api/v1/consents", headers=headers)).json()["items"]
    ai = next(item for item in consents if item["type"] == "ai_extraction")
    async with session_factory() as session:
        from app.models.consent import Consent

        row = await session.get(Consent, UUID(ai["id"]))
        assert row is not None
        row.revoked_at = datetime.now(UTC)
        await session.commit()
    assert await run_jobs(session_factory, mock, file_store) == 1
    assert mock.calls == 0
    async with session_factory() as session:
        job = (await session.execute(select(Job))).scalar_one()
        assert job.status == "failed"
        assert job.last_error == "consent_required"


async def test_stuck_running_job_is_reclaimed_and_run(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    mock: MockExtractor,
    session_factory: async_sessionmaker[AsyncSession],
    file_store: MemoryFileStore,
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_ai(client, headers)
    document = await from_sample(client, headers, profile_id)
    await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    now = datetime.now(UTC)
    async with session_factory() as session:
        from sqlalchemy import update

        await session.execute(
            update(Job).values(status="running", attempts=1, updated_at=now - timedelta(minutes=11))
        )
        await session.commit()
    assert await run_jobs(session_factory, mock, file_store, now) == 1
    assert mock.calls == 1
    async with session_factory() as session:
        job = (await session.execute(select(Job))).scalar_one()
        assert job.status == "done"


async def test_stuck_running_job_at_max_attempts_fails(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    mock: MockExtractor,
    session_factory: async_sessionmaker[AsyncSession],
    file_store: MemoryFileStore,
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_ai(client, headers)
    document = await from_sample(client, headers, profile_id)
    await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    now = datetime.now(UTC)
    async with session_factory() as session:
        from sqlalchemy import update

        await session.execute(
            update(Job).values(status="running", attempts=5, updated_at=now - timedelta(minutes=11))
        )
        await session.commit()
    assert await run_jobs(session_factory, mock, file_store, now) == 0
    assert mock.calls == 0
    async with session_factory() as session:
        job = (await session.execute(select(Job))).scalar_one()
        extraction = (await session.execute(select(Extraction))).scalar_one()
        assert job.status == "failed"
        assert extraction.status == "failed"
        assert extraction.error == "job_lease_expired"


async def test_document_delete_purges_extraction_and_job(
    client: AsyncClient,
    make_token: TokenFactory,
    user_a: UUID,
    mock: MockExtractor,
    session_factory: async_sessionmaker[AsyncSession],
    file_store: MemoryFileStore,
) -> None:
    headers, profile_id = await onboard(client, make_token, user_a)
    await grant_ai(client, headers)
    document = await from_sample(client, headers, profile_id)
    await client.post(f"/api/v1/documents/{document['id']}/extract", headers=headers)
    await run_jobs(session_factory, mock, file_store)
    assert (
        await client.delete(f"/api/v1/documents/{document['id']}", headers=headers)
    ).status_code == 204
    async with session_factory() as session:
        from sqlalchemy import func

        assert (
            await session.execute(select(func.count()).select_from(Extraction))
        ).scalar_one() == 0
        assert (await session.execute(select(func.count()).select_from(Job))).scalar_one() == 0

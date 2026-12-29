import argparse
import logging
from uuid import uuid4

import pytest
from httpx import AsyncClient

from app.core.config import Settings
from app.core.logging import RedactingFilter
from app.core.ratelimit import RateLimiter, export_limiter, sensitive_limiter
from app.scripts.remove_demo_data import confirmed, inventory


async def test_security_headers_present(client: AsyncClient) -> None:
    response = await client.get("/api/v1/health")
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["cache-control"] == "no-store"
    assert "frame-ancestors 'none'" in response.headers["content-security-policy"]


async def test_cors_rejects_unknown_origin(client: AsyncClient) -> None:
    response = await client.options(
        "/api/v1/health",
        headers={
            "Origin": "https://evil.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.headers.get("access-control-allow-origin") is None


async def test_cors_allows_admin_origin(client: AsyncClient) -> None:
    response = await client.options(
        "/api/v1/health",
        headers={
            "Origin": "http://localhost:3001",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.headers.get("access-control-allow-origin") == "http://localhost:3001"


def test_cors_wildcard_is_dropped() -> None:
    settings = Settings(cors_allowed_origins="*,https://admin.example.test/")
    assert settings.cors_origins == ["https://admin.example.test"]


def test_log_redaction_hides_bearer_and_keys() -> None:
    record = logging.LogRecord(
        name="test",
        level=logging.WARNING,
        pathname="",
        lineno=0,
        msg="Authorization: Bearer abc.def.ghi api_key=secret-value",
        args=(),
        exc_info=None,
    )
    assert RedactingFilter().filter(record) is True
    message = record.getMessage()
    assert "abc.def.ghi" not in message
    assert "secret-value" not in message


def test_sensitive_limiters_block_after_limit() -> None:
    limiter = RateLimiter(limit=2, window_seconds=3600, code="rate_limited")
    user_id = uuid4()
    limiter.check(user_id)
    limiter.check(user_id)
    with pytest.raises(Exception) as caught:
        limiter.check(user_id)
    assert getattr(caught.value, "status_code", None) == 429
    assert sensitive_limiter._limit == 30
    assert export_limiter._limit == 5


def test_demo_removal_requires_both_gates(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("REMOVE_DEMO_DATA", raising=False)
    assert confirmed(argparse.Namespace(confirm=False)) is False
    assert confirmed(argparse.Namespace(confirm=True)) is False
    monkeypatch.setenv("REMOVE_DEMO_DATA", "1")
    assert confirmed(argparse.Namespace(confirm=False)) is False
    assert confirmed(argparse.Namespace(confirm=True)) is True


async def test_demo_inventory_counts_without_deleting(session_factory: object) -> None:
    async with session_factory() as session:  # type: ignore[operator]
        found = await inventory(session, [])
    assert found["seed_auth_users"] == 0
    assert set(found) == {
        "seed_auth_users",
        "seed_app_users",
        "demo_profiles",
        "demo_clinics",
        "demo_professionals",
        "demo_treatment_plans",
        "sample_documents",
        "sample_prescriptions",
        "sample_medicines",
    }

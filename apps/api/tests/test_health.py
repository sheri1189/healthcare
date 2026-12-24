from fastapi import FastAPI
from httpx import AsyncClient

from app import __version__
from app.schemas.health import ProbeStatus
from app.services.health import check_database, check_supabase


def override_probes(application: FastAPI, database: ProbeStatus, supabase: ProbeStatus) -> None:
    async def fake_database() -> ProbeStatus:
        return database

    async def fake_supabase() -> ProbeStatus:
        return supabase

    application.dependency_overrides[check_database] = fake_database
    application.dependency_overrides[check_supabase] = fake_supabase


async def test_health_ok(application: FastAPI, client: AsyncClient) -> None:
    override_probes(application, "ok", "ok")
    response = await client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "app": "Shifora",
        "version": __version__,
        "database": "ok",
        "supabase": "ok",
    }


async def test_health_degraded_when_database_unavailable(
    application: FastAPI, client: AsyncClient
) -> None:
    override_probes(application, "unavailable", "ok")
    response = await client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "degraded"
    assert body["database"] == "unavailable"


async def test_health_degraded_when_supabase_unavailable(
    application: FastAPI, client: AsyncClient
) -> None:
    override_probes(application, "ok", "unavailable")
    response = await client.get("/api/v1/health")
    assert response.json()["status"] == "degraded"


async def test_health_not_configured_is_not_degraded(
    application: FastAPI, client: AsyncClient
) -> None:
    override_probes(application, "not_configured", "not_configured")
    response = await client.get("/api/v1/health")
    assert response.json()["status"] == "ok"


async def test_real_probes_report_not_configured_without_env(client: AsyncClient) -> None:
    response = await client.get("/api/v1/health")
    body = response.json()
    assert body["database"] == "not_configured"
    assert body["supabase"] == "not_configured"


async def test_unknown_route_uses_error_shape(client: AsyncClient) -> None:
    response = await client.get("/api/v1/missing")
    assert response.status_code == 404
    assert response.json() == {"code": "not_found", "message": "Not Found"}

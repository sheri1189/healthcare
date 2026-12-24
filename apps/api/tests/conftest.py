from collections.abc import AsyncIterator

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings
from app.main import create_app

TEST_ENV = {
    "DATABASE_URL": "",
    "SUPABASE_URL": "",
    "SUPABASE_SECRET_KEY": "",
    "GEMINI_API_KEY": "",
    "GEMINI_MODEL": "",
    "GEMINI_TIER": "free",
    "AI_DAILY_CAP_PER_USER": "10",
}


@pytest.fixture(autouse=True)
def isolated_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    for key, value in TEST_ENV.items():
        monkeypatch.setenv(key, value)
    get_settings.cache_clear()


@pytest.fixture
def application() -> FastAPI:
    return create_app()


@pytest.fixture
async def client(application: FastAPI) -> AsyncIterator[AsyncClient]:
    transport = ASGITransport(app=application)
    async with AsyncClient(transport=transport, base_url="http://test") as http_client:
        yield http_client

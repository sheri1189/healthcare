import time
from collections.abc import AsyncIterator, Callable
from types import SimpleNamespace
from typing import Any
from uuid import UUID, uuid4

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from jwt import PyJWKClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.core.auth import TokenVerifier, get_token_verifier
from app.core.config import get_settings
from app.core.db import get_session
from app.core.ratelimit import alert_report_limiter, blood_request_limiter, upload_limiter
from app.main import create_app
from app.models import Base
from app.services.accounts import get_auth_admin
from app.services.storage import get_file_store

TEST_ENV = {
    "DATABASE_URL": "",
    "SUPABASE_URL": "",
    "SUPABASE_SECRET_KEY": "",
    "GEMINI_API_KEY": "",
    "GEMINI_MODEL": "",
    "GEMINI_TIER": "free",
    "AI_DAILY_CAP_PER_USER": "10",
    "AI_PROVIDER": "mock",
    "WORKERS_ENABLED": "false",
}

TEST_SUPABASE_URL = "https://project.example.test"
TEST_ISSUER = f"{TEST_SUPABASE_URL}/auth/v1"

TokenFactory = Callable[..., str]


class StaticJwksClient(PyJWKClient):
    def __init__(self, public_key: Any) -> None:
        super().__init__(f"{TEST_ISSUER}/.well-known/jwks.json")
        self._public_key = public_key

    def get_signing_key_from_jwt(self, token: str | bytes) -> Any:
        return SimpleNamespace(key=self._public_key)


class MemoryFileStore:
    def __init__(self) -> None:
        self.files: dict[str, tuple[bytes, str]] = {}

    async def put(self, path: str, data: bytes, mime: str) -> None:
        self.files[path] = (data, mime)

    async def get(self, path: str) -> bytes:
        return self.files[path][0]

    async def remove(self, path: str) -> None:
        self.files.pop(path, None)

    async def signed_url(self, path: str, seconds: int = 300) -> str:
        return f"memory://{path}?expires={seconds}"


class FakeAuthAdmin:
    def __init__(self) -> None:
        self.deleted: list[UUID] = []
        self.fail = False

    async def delete_user(self, user_id: UUID) -> None:
        if self.fail:
            raise RuntimeError("auth unavailable")
        self.deleted.append(user_id)


@pytest.fixture
def file_store() -> MemoryFileStore:
    return MemoryFileStore()


@pytest.fixture
def auth_admin() -> FakeAuthAdmin:
    return FakeAuthAdmin()


@pytest.fixture(autouse=True)
def reset_limiters() -> None:
    upload_limiter.reset()
    alert_report_limiter.reset()
    blood_request_limiter.reset()


@pytest.fixture(autouse=True)
def isolated_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    for key, value in TEST_ENV.items():
        monkeypatch.setenv(key, value)
    get_settings.cache_clear()


@pytest.fixture(scope="session")
def signing_keys() -> tuple[Any, Any]:
    return rsa.generate_private_key(public_exponent=65537, key_size=2048), rsa.generate_private_key(
        public_exponent=65537, key_size=2048
    )


def _pem(private_key: Any) -> bytes:
    pem: bytes = private_key.private_bytes(
        serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8,
        serialization.NoEncryption(),
    )
    return pem


@pytest.fixture
def make_token(signing_keys: tuple[Any, Any]) -> TokenFactory:
    trusted, _ = signing_keys

    def build(
        user_id: UUID,
        *,
        email: str | None = None,
        audience: str = "authenticated",
        issuer: str = TEST_ISSUER,
        expires_in: int = 3600,
        issued_in: int = 0,
        key: Any = None,
    ) -> str:
        claims: dict[str, Any] = {
            "sub": str(user_id),
            "aud": audience,
            "iss": issuer,
            "iat": int(time.time()) + issued_in,
            "exp": int(time.time()) + expires_in + issued_in,
            "email": email or f"{user_id.hex[:8]}@example.test",
        }
        return jwt.encode(claims, _pem(key or trusted), algorithm="RS256")

    return build


@pytest.fixture
async def session_factory() -> AsyncIterator[async_sessionmaker[AsyncSession]]:
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        poolclass=StaticPool,
        connect_args={"check_same_thread": False},
    )
    async with engine.begin() as connection:
        tables = list(Base.metadata.sorted_tables)
        await connection.run_sync(lambda sync: Base.metadata.create_all(sync, tables=tables))
    yield async_sessionmaker(engine, expire_on_commit=False)
    await engine.dispose()


@pytest.fixture
def application(
    signing_keys: tuple[Any, Any],
    session_factory: async_sessionmaker[AsyncSession],
    file_store: MemoryFileStore,
    auth_admin: FakeAuthAdmin,
) -> FastAPI:
    trusted, _ = signing_keys
    app = create_app()
    verifier = TokenVerifier(TEST_SUPABASE_URL, "secret", StaticJwksClient(trusted.public_key()))

    async def override_session() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_token_verifier] = lambda: verifier
    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_file_store] = lambda: file_store
    app.dependency_overrides[get_auth_admin] = lambda: auth_admin
    return app


@pytest.fixture
async def client(application: FastAPI) -> AsyncIterator[AsyncClient]:
    transport = ASGITransport(app=application)
    async with AsyncClient(transport=transport, base_url="http://test") as http_client:
        yield http_client


@pytest.fixture
def user_a() -> UUID:
    return uuid4()


@pytest.fixture
def user_b() -> UUID:
    return uuid4()


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}

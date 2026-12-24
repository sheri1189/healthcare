from typing import Any
from uuid import UUID

import jwt
import pytest
from httpx import AsyncClient

from app.core.auth import TokenVerifier
from app.core.errors import ApiError
from tests.conftest import TEST_SUPABASE_URL, TokenFactory, bearer

ONBOARD = {"age_confirmed": True, "role": "patient", "language": "de", "theme": "dark"}


async def test_missing_token_is_rejected(client: AsyncClient) -> None:
    response = await client.get("/api/v1/me")
    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"


async def test_malformed_token_is_rejected(client: AsyncClient) -> None:
    response = await client.get("/api/v1/me", headers=bearer("not-a-token"))
    assert response.status_code == 401


async def test_expired_token_is_rejected(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    token = make_token(user_a, expires_in=-600)
    response = await client.get("/api/v1/me", headers=bearer(token))
    assert response.status_code == 401


async def test_small_clock_skew_is_tolerated(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    token = make_token(user_a, issued_in=600)
    response = await client.get("/api/v1/me", headers=bearer(token))
    assert response.status_code == 404
    assert response.json()["code"] == "not_onboarded"


async def test_wrong_audience_is_rejected(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    token = make_token(user_a, audience="anon")
    response = await client.get("/api/v1/me", headers=bearer(token))
    assert response.status_code == 401


async def test_wrong_issuer_is_rejected(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    token = make_token(user_a, issuer="https://evil.example.test/auth/v1")
    response = await client.get("/api/v1/me", headers=bearer(token))
    assert response.status_code == 401


async def test_token_signed_by_another_key_is_rejected(
    client: AsyncClient, make_token: TokenFactory, signing_keys: tuple[Any, Any], user_a: UUID
) -> None:
    token = make_token(user_a, key=signing_keys[1])
    response = await client.get("/api/v1/me", headers=bearer(token))
    assert response.status_code == 401


async def test_unsigned_token_is_rejected(client: AsyncClient, user_a: UUID) -> None:
    token = jwt.encode({"sub": str(user_a), "aud": "authenticated"}, key="", algorithm="none")
    response = await client.get("/api/v1/me", headers=bearer(token))
    assert response.status_code == 401


async def test_hs256_tokens_use_the_auth_server(
    monkeypatch: pytest.MonkeyPatch, user_a: UUID
) -> None:
    verifier = TokenVerifier(TEST_SUPABASE_URL, "secret")
    seen: list[str] = []

    async def fake(self: TokenVerifier, token: str) -> Any:
        seen.append(token)
        raise ApiError(401, "unauthorized", "no")

    monkeypatch.setattr(TokenVerifier, "_verify_with_auth_server", fake)
    token = jwt.encode({"sub": str(user_a)}, key="k" * 32, algorithm="HS256")
    with pytest.raises(ApiError):
        await verifier.verify(token)
    assert seen == [token]


async def test_valid_token_without_onboarding_gets_clear_error(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    response = await client.get("/api/v1/me", headers=bearer(make_token(user_a)))
    assert response.status_code == 404
    assert response.json()["code"] == "not_onboarded"


async def test_onboarding_requires_age_confirmation(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers = bearer(make_token(user_a))
    response = await client.post(
        "/api/v1/me/onboard", json={**ONBOARD, "age_confirmed": False}, headers=headers
    )
    assert response.status_code == 422
    response = await client.post("/api/v1/me/onboard", json={"role": "patient"}, headers=headers)
    assert response.status_code == 422


async def test_only_patient_role_is_active(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    for role in ("doctor", "admin", "pharmacist"):
        response = await client.post(
            "/api/v1/me/onboard",
            json={**ONBOARD, "role": role},
            headers=bearer(make_token(user_a)),
        )
        assert response.status_code == 422


async def test_onboarding_creates_user_and_is_idempotent(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers = bearer(make_token(user_a, email="a@example.test"))
    first = await client.post("/api/v1/me/onboard", json=ONBOARD, headers=headers)
    second = await client.post(
        "/api/v1/me/onboard", json={**ONBOARD, "language": "fr"}, headers=headers
    )
    assert first.status_code == 200
    assert second.status_code == 200
    body = second.json()
    assert body["id"] == str(user_a)
    assert body["email"] == "a@example.test"
    assert body["language"] == "de"
    assert body["role"] == "patient"
    assert body["age_confirmed_at"] is not None


async def test_users_only_see_their_own_account(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    await client.post("/api/v1/me/onboard", json=ONBOARD, headers=bearer(make_token(user_a)))
    await client.post(
        "/api/v1/me/onboard",
        json={**ONBOARD, "language": "tr"},
        headers=bearer(make_token(user_b)),
    )
    a = await client.get("/api/v1/me", headers=bearer(make_token(user_a)))
    b = await client.get("/api/v1/me", headers=bearer(make_token(user_b)))
    assert a.json()["id"] == str(user_a)
    assert a.json()["language"] == "de"
    assert b.json()["id"] == str(user_b)
    assert b.json()["language"] == "tr"


async def test_update_me_changes_only_own_row(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    for user in (user_a, user_b):
        await client.post("/api/v1/me/onboard", json=ONBOARD, headers=bearer(make_token(user)))
    updated = await client.patch(
        "/api/v1/me", json={"language": "es"}, headers=bearer(make_token(user_a))
    )
    other = await client.get("/api/v1/me", headers=bearer(make_token(user_b)))
    assert updated.json()["language"] == "es"
    assert other.json()["language"] == "de"
    invalid = await client.patch(
        "/api/v1/me", json={"language": "ur"}, headers=bearer(make_token(user_a))
    )
    assert invalid.status_code == 422

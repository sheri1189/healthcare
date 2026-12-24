from uuid import UUID, uuid4

from httpx import AsyncClient

from tests.conftest import TokenFactory, bearer

ONBOARD = {"age_confirmed": True, "role": "patient", "language": "en", "theme": "system"}


async def onboard(client: AsyncClient, make_token: TokenFactory, user: UUID) -> dict[str, str]:
    headers = bearer(make_token(user, email=f"{user.hex[:6]}@example.test"))
    await client.post("/api/v1/me/onboard", json=ONBOARD, headers=headers)
    return headers


async def test_consents_require_authentication(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/consents")).status_code == 401
    assert (await client.post("/api/v1/consents", json={"type": "terms"})).status_code == 401


async def test_grant_is_idempotent_and_listed(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers = await onboard(client, make_token, user_a)
    first = await client.post(
        "/api/v1/consents", json={"type": "upload_documents"}, headers=headers
    )
    assert first.status_code == 201
    second = await client.post(
        "/api/v1/consents", json={"type": "upload_documents"}, headers=headers
    )
    assert second.status_code == 200
    assert second.json()["id"] == first.json()["id"]
    listing = await client.get("/api/v1/consents", headers=headers)
    assert listing.json()["total"] == 1


async def test_revoke_hides_consent_and_allows_regrant(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers = await onboard(client, make_token, user_a)
    first = await client.post("/api/v1/consents", json={"type": "terms"}, headers=headers)
    consent_id = first.json()["id"]
    revoked = await client.delete(f"/api/v1/consents/{consent_id}", headers=headers)
    assert revoked.status_code == 204
    assert (await client.get("/api/v1/consents", headers=headers)).json()["total"] == 0
    history = await client.get("/api/v1/consents?active_only=false", headers=headers)
    assert history.json()["total"] == 1
    assert history.json()["items"][0]["revoked_at"] is not None
    again = await client.post("/api/v1/consents", json={"type": "terms"}, headers=headers)
    assert again.status_code == 201
    assert again.json()["id"] != consent_id


async def test_other_user_cannot_revoke_or_see_consent(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    headers_a = await onboard(client, make_token, user_a)
    headers_b = await onboard(client, make_token, user_b)
    created = await client.post("/api/v1/consents", json={"type": "privacy"}, headers=headers_a)
    consent_id = created.json()["id"]
    response = await client.delete(f"/api/v1/consents/{consent_id}", headers=headers_b)
    assert response.status_code == 404
    assert (await client.get("/api/v1/consents", headers=headers_b)).json()["total"] == 0
    assert (await client.get("/api/v1/consents", headers=headers_a)).json()["total"] == 1


async def test_consent_for_another_users_profile_is_denied(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID, user_b: UUID
) -> None:
    headers_a = await onboard(client, make_token, user_a)
    headers_b = await onboard(client, make_token, user_b)
    profiles = await client.get("/api/v1/profiles", headers=headers_a)
    profile_id = profiles.json()["items"][0]["id"]
    denied = await client.post(
        "/api/v1/consents",
        json={"type": "share_record", "profile_id": profile_id},
        headers=headers_b,
    )
    assert denied.status_code == 404
    allowed = await client.post(
        "/api/v1/consents",
        json={"type": "share_record", "profile_id": profile_id},
        headers=headers_a,
    )
    assert allowed.status_code == 201
    missing = await client.post(
        "/api/v1/consents",
        json={"type": "share_record", "profile_id": str(uuid4())},
        headers=headers_a,
    )
    assert missing.status_code == 404


async def test_unknown_consent_type_is_rejected(
    client: AsyncClient, make_token: TokenFactory, user_a: UUID
) -> None:
    headers = await onboard(client, make_token, user_a)
    response = await client.post("/api/v1/consents", json={"type": "marketing"}, headers=headers)
    assert response.status_code == 422

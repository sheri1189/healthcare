import asyncio
from dataclasses import dataclass
from functools import lru_cache
from typing import Annotated, Any
from uuid import UUID

import httpx
import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient

from app.core.config import get_settings
from app.core.errors import ApiError

ASYMMETRIC_ALGORITHMS = ("ES256", "RS256", "EdDSA")
AUDIENCE = "authenticated"
USER_LOOKUP_TIMEOUT_SECONDS = 5.0
JWKS_CACHE_SECONDS = 600
CLOCK_SKEW_LEEWAY_SECONDS = 60

bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthUser:
    id: UUID
    email: str | None


def unauthorized(message: str = "Sign in again to continue") -> ApiError:
    return ApiError(401, "unauthorized", message)


class TokenVerifier:
    def __init__(
        self,
        supabase_url: str,
        secret_key: str,
        jwks_client: PyJWKClient | None = None,
    ) -> None:
        self._issuer = f"{supabase_url}/auth/v1"
        self._user_url = f"{supabase_url}/auth/v1/user"
        self._secret_key = secret_key
        self._jwks_client = jwks_client or PyJWKClient(
            f"{supabase_url}/auth/v1/.well-known/jwks.json",
            cache_keys=True,
            lifespan=JWKS_CACHE_SECONDS,
        )

    async def verify(self, token: str) -> AuthUser:
        try:
            header = jwt.get_unverified_header(token)
        except jwt.PyJWTError as exc:
            raise unauthorized() from exc
        algorithm = header.get("alg")
        if algorithm in ASYMMETRIC_ALGORITHMS:
            return await self._verify_with_jwks(token, str(algorithm))
        if algorithm == "HS256":
            return await self._verify_with_auth_server(token)
        raise unauthorized()

    async def _verify_with_jwks(self, token: str, algorithm: str) -> AuthUser:
        try:
            signing_key = await asyncio.to_thread(self._jwks_client.get_signing_key_from_jwt, token)
            claims: dict[str, Any] = jwt.decode(
                token,
                signing_key.key,
                algorithms=[algorithm],
                audience=AUDIENCE,
                issuer=self._issuer,
                leeway=CLOCK_SKEW_LEEWAY_SECONDS,
                options={"require": ["exp", "sub"], "verify_iat": False},
            )
            return AuthUser(id=UUID(str(claims["sub"])), email=_email_of(claims))
        except (jwt.PyJWTError, ValueError) as exc:
            raise unauthorized() from exc

    async def _verify_with_auth_server(self, token: str) -> AuthUser:
        headers = {"apikey": self._secret_key, "Authorization": f"Bearer {token}"}
        try:
            async with httpx.AsyncClient(timeout=USER_LOOKUP_TIMEOUT_SECONDS) as client:
                response = await client.get(self._user_url, headers=headers)
            if response.status_code != 200:
                raise unauthorized()
            body: dict[str, Any] = response.json()
            return AuthUser(id=UUID(str(body["id"])), email=_email_of(body))
        except (httpx.HTTPError, KeyError, ValueError) as exc:
            raise unauthorized() from exc


def _email_of(claims: dict[str, Any]) -> str | None:
    email = claims.get("email")
    return email if isinstance(email, str) else None


@lru_cache
def get_token_verifier() -> TokenVerifier:
    settings = get_settings()
    return TokenVerifier(settings.supabase_url, settings.supabase_secret_key.get_secret_value())


async def get_auth_user(
    _: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    verifier: Annotated[TokenVerifier, Depends(get_token_verifier)],
) -> AuthUser:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise unauthorized()
    return await verifier.verify(credentials.credentials)

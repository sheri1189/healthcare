from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.auth import AuthUser, get_auth_user
from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.core.ratelimit import export_limiter
from app.models.push import PushToken
from app.models.user import User
from app.schemas.account import (
    MeResponse,
    MeUpdate,
    OnboardRequest,
    PushTokenRequest,
    PushTokenResponse,
)
from app.services.accounts import AuthAdmin, erase_account, export_account, get_auth_admin
from app.services.audit import record_audit
from app.services.caregiver_alerts import has_alert_consent
from app.services.profiles import ensure_self_profile
from app.services.storage import FileStore, get_file_store

router = APIRouter(prefix="/me", tags=["account"])


def _response(user: User, email: str | None) -> MeResponse:
    response = MeResponse.model_validate(user)
    response.email = email
    return response


@router.get("", response_model=MeResponse)
async def read_me(
    auth_user: Annotated[AuthUser, Depends(get_auth_user)],
    user: Annotated[User, Depends(get_current_user)],
) -> MeResponse:
    return _response(user, auth_user.email)


@router.post("/onboard", response_model=MeResponse)
async def onboard(
    body: OnboardRequest,
    auth_user: Annotated[AuthUser, Depends(get_auth_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> MeResponse:
    existing = await session.get(User, auth_user.id)
    if existing is not None and existing.deleted_at is None:
        return _response(existing, auth_user.email)
    if existing is not None:
        await session.delete(existing)
        await session.flush()
    user = User(
        id=auth_user.id,
        role=body.role,
        language=body.language,
        theme=body.theme,
        status="active",
        age_confirmed_at=datetime.now(UTC),
    )
    session.add(user)
    await session.flush()
    await ensure_self_profile(session, user, auth_user.email)
    await session.commit()
    await session.refresh(user)
    return _response(user, auth_user.email)


@router.patch("", response_model=MeResponse)
async def update_me(
    body: MeUpdate,
    auth_user: Annotated[AuthUser, Depends(get_auth_user)],
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> MeResponse:
    if body.language is not None:
        user.language = body.language
    if body.theme is not None:
        user.theme = body.theme
    if body.caregiver_alert_delay_minutes is not None:
        user.caregiver_alert_delay_minutes = body.caregiver_alert_delay_minutes
    await session.commit()
    await session.refresh(user)
    return _response(user, auth_user.email)


@router.get("/export")
async def export_me(
    request: Request,
    auth_user: Annotated[AuthUser, Depends(get_auth_user)],
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> dict[str, Any]:
    export_limiter.check(user.id)
    payload = await export_account(session, user, auth_user.email)
    record_audit(session, request, user.id, "account.export", "user", user.id)
    await session.commit()
    return payload


@router.delete("", status_code=204)
async def delete_me(
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    store: Annotated[FileStore, Depends(get_file_store)],
    auth_admin: Annotated[AuthAdmin, Depends(get_auth_admin)],
) -> Response:
    export_limiter.check(user.id)
    record_audit(session, request, user.id, "account.delete", "user", user.id)
    await erase_account(session, store, auth_admin, user)
    await session.commit()
    return Response(status_code=204)


@router.post("/push-tokens", response_model=PushTokenResponse)
async def register_push_token(
    body: PushTokenRequest,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PushTokenResponse:
    if not await has_alert_consent(session, user.id):
        raise ApiError(
            403,
            "consent_required",
            "Allow family alerts in Privacy and consents first",
        )
    existing = (
        await session.execute(select(PushToken).where(PushToken.token == body.token))
    ).scalar_one_or_none()
    if existing is None:
        session.add(PushToken(user_id=user.id, token=body.token, platform=body.platform))
    else:
        existing.user_id = user.id
        existing.platform = body.platform
    record_audit(session, request, user.id, "push_token.register", "user", user.id)
    await session.commit()
    return PushTokenResponse(registered=True)


@router.delete("/push-tokens", response_model=PushTokenResponse)
async def remove_push_token(
    body: PushTokenRequest,
    request: Request,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> PushTokenResponse:
    await session.execute(
        delete(PushToken).where(PushToken.token == body.token, PushToken.user_id == user.id)
    )
    record_audit(session, request, user.id, "push_token.remove", "user", user.id)
    await session.commit()
    return PushTokenResponse(registered=False)

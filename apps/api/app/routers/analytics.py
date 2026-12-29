from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_session
from app.core.errors import ApiError
from app.core.permissions import get_current_user
from app.models.user import User
from app.schemas.analytics import PatientAnalytics
from app.schemas.clinic import ClinicAnalytics
from app.services.access import get_readable_profile
from app.services.analytics import clinic_analytics, patient_analytics
from app.services.audit import record_audit
from app.services.clinic import require_staff

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/patient", response_model=PatientAnalytics)
async def patient(
    request: Request,
    profile_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    days: int = 7,
) -> PatientAnalytics:
    if days not in (7, 30, 90):
        raise ApiError(422, "invalid_range", "Choose 7, 30 or 90 days")
    await get_readable_profile(session, user.id, profile_id)
    result = await patient_analytics(session, profile_id, days)
    record_audit(session, request, user.id, "analytics.patient", "profile", profile_id)
    await session.commit()
    return result


@router.get("/clinic", response_model=ClinicAnalytics)
async def clinic(
    request: Request,
    clinic_id: UUID,
    user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    days: int = 30,
) -> ClinicAnalytics:
    if days not in (7, 30, 90):
        raise ApiError(422, "invalid_range", "Choose 7, 30 or 90 days")
    await require_staff(session, clinic_id, user.id)
    result = await clinic_analytics(session, clinic_id, days)
    record_audit(session, request, user.id, "analytics.clinic", "clinic", clinic_id)
    await session.commit()
    return result

import asyncio
import logging
from datetime import UTC, datetime
from functools import lru_cache
from typing import Any, Protocol
from uuid import UUID

from fastapi.encoders import jsonable_encoder
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from supabase import Client

from app.core.supabase import get_admin_client
from app.models.access import CaregiverAlert, ProfileAccess
from app.models.consent import Consent
from app.models.document import Document
from app.models.extraction import Extraction
from app.models.followup import Followup
from app.models.job import Job
from app.models.medicine import DoseLog, DoseSchedule, Prescription, PrescriptionItem
from app.models.profile import Profile
from app.models.user import User
from app.models.vital import Vital
from app.schemas.consent import ConsentResponse
from app.schemas.document import DocumentResponse
from app.schemas.medicine import DoseLogRow
from app.schemas.profile import ProfileResponse
from app.schemas.vital import VitalResponse
from app.services.dose_list import aware
from app.services.medicines import load_prescriptions
from app.services.storage import FileStore

logger = logging.getLogger("shifora.accounts")

EXPORT_VERSION = 2


class AuthAdmin(Protocol):
    async def delete_user(self, user_id: UUID) -> None: ...


class SupabaseAuthAdmin:
    def __init__(self, client: Client) -> None:
        self._client = client

    def _delete(self, user_id: UUID) -> None:
        self._client.auth.admin.delete_user(str(user_id))

    async def delete_user(self, user_id: UUID) -> None:
        await asyncio.to_thread(self._delete, user_id)


@lru_cache
def get_auth_admin() -> AuthAdmin:
    return SupabaseAuthAdmin(get_admin_client())


async def export_account(session: AsyncSession, user: User, email: str | None) -> dict[str, Any]:
    profiles = (
        (
            await session.execute(
                select(Profile)
                .where(Profile.owner_user_id == user.id, Profile.deleted_at.is_(None))
                .order_by(Profile.created_at)
            )
        )
        .scalars()
        .all()
    )
    profile_ids = [profile.id for profile in profiles]
    consents = (
        (
            await session.execute(
                select(Consent).where(Consent.user_id == user.id).order_by(Consent.granted_at)
            )
        )
        .scalars()
        .all()
    )
    documents = (
        (
            await session.execute(
                select(Document)
                .where(Document.profile_id.in_(profile_ids), Document.deleted_at.is_(None))
                .order_by(Document.created_at)
            )
        )
        .scalars()
        .all()
    )
    vitals = (
        (
            await session.execute(
                select(Vital)
                .where(Vital.profile_id.in_(profile_ids), Vital.deleted_at.is_(None))
                .order_by(Vital.measured_at)
            )
        )
        .scalars()
        .all()
    )
    prescription_ids = list(
        (
            await session.execute(
                select(Prescription.id).where(
                    Prescription.profile_id.in_(profile_ids), Prescription.deleted_at.is_(None)
                )
            )
        )
        .scalars()
        .all()
    )
    prescriptions = await load_prescriptions(session, prescription_ids)
    logs = (
        await session.execute(
            select(DoseLog, PrescriptionItem.name)
            .join(DoseSchedule, DoseSchedule.id == DoseLog.schedule_id)
            .join(PrescriptionItem, PrescriptionItem.id == DoseSchedule.item_id)
            .join(Prescription, Prescription.id == PrescriptionItem.prescription_id)
            .where(Prescription.profile_id.in_(profile_ids))
            .order_by(DoseLog.due_at)
        )
    ).all()
    dose_logs = [
        DoseLogRow(
            medicine=name, due_at=aware(log.due_at), status=log.status, acted_at=log.acted_at
        )
        for log, name in logs
    ]
    followups = (
        (
            await session.execute(
                select(Followup)
                .where(Followup.profile_id.in_(profile_ids))
                .order_by(Followup.due_on, Followup.day_number)
            )
        )
        .scalars()
        .all()
    )
    grants = (
        (
            await session.execute(
                select(ProfileAccess)
                .where(ProfileAccess.profile_id.in_(profile_ids))
                .order_by(ProfileAccess.created_at)
            )
        )
        .scalars()
        .all()
    )
    extractions = (
        (
            await session.execute(
                select(Extraction)
                .where(Extraction.user_id == user.id)
                .order_by(Extraction.created_at)
            )
        )
        .scalars()
        .all()
    )
    received_grants = (
        (
            await session.execute(
                select(ProfileAccess)
                .where(ProfileAccess.grantee_user_id == user.id)
                .order_by(ProfileAccess.created_at)
            )
        )
        .scalars()
        .all()
    )
    received_alerts = (
        (
            await session.execute(
                select(CaregiverAlert)
                .where(CaregiverAlert.grantee_user_id == user.id)
                .order_by(CaregiverAlert.due_at)
            )
        )
        .scalars()
        .all()
    )
    payload: dict[str, Any] = {
        "export_version": EXPORT_VERSION,
        "exported_at": datetime.now(UTC),
        "account": {
            "id": user.id,
            "email": email,
            "role": user.role,
            "language": user.language,
            "theme": user.theme,
            "created_at": user.created_at,
            "age_confirmed_at": user.age_confirmed_at,
        },
        "profiles": [ProfileResponse.model_validate(item) for item in profiles],
        "consents": [ConsentResponse.model_validate(item) for item in consents],
        "documents": [DocumentResponse.model_validate(item) for item in documents],
        "prescriptions": prescriptions,
        "dose_logs": dose_logs,
        "vitals": [VitalResponse.model_validate(item) for item in vitals],
        "followups": [
            {
                "profile_id": item.profile_id,
                "prescription_id": item.prescription_id,
                "day_number": item.day_number,
                "due_on": item.due_on,
                "answer": item.answer,
                "answered_at": item.answered_at,
            }
            for item in followups
        ],
        "caregiver_access": [
            {
                "profile_id": item.profile_id,
                "accepted": item.grantee_user_id is not None,
                "scope": item.scope,
                "created_at": item.created_at,
                "expires_at": item.expires_at,
                "revoked_at": item.revoked_at,
            }
            for item in grants
        ],
        "shared_with_me": [
            {
                "profile_id": item.profile_id,
                "scope": item.scope,
                "created_at": item.created_at,
                "expires_at": item.expires_at,
                "revoked_at": item.revoked_at,
            }
            for item in received_grants
        ],
        "received_caregiver_alerts": [
            {
                "profile_id": item.profile_id,
                "kind": item.kind,
                "due_at": aware(item.due_at),
                "seen_at": item.seen_at,
                "created_at": item.created_at,
            }
            for item in received_alerts
        ],
        "ai_extractions": [
            {
                "document_id": item.document_id,
                "status": item.status,
                "provider": item.provider,
                "created_at": item.created_at,
                "result": item.result_json,
            }
            for item in extractions
        ],
        "notes": [
            "Document files are not inside this export. Open each one in Records to save it.",
            "The emergency card is stored only on your phone and is not part of this export.",
        ],
    }
    encoded: dict[str, Any] = jsonable_encoder(payload)
    return encoded


async def erase_account(
    session: AsyncSession, store: FileStore, auth_admin: AuthAdmin, user: User
) -> int:
    profile_ids = list(
        (await session.execute(select(Profile.id).where(Profile.owner_user_id == user.id)))
        .scalars()
        .all()
    )
    paths = list(
        (
            await session.execute(
                select(Document.file_path).where(Document.profile_id.in_(profile_ids))
            )
        )
        .scalars()
        .all()
    )
    for path in paths:
        try:
            await store.remove(path)
        except Exception:
            logger.warning("could not remove a stored file during account deletion")
    prescription_ids = select(Prescription.id).where(Prescription.profile_id.in_(profile_ids))
    item_ids = select(PrescriptionItem.id).where(
        PrescriptionItem.prescription_id.in_(prescription_ids)
    )
    schedule_ids = select(DoseSchedule.id).where(DoseSchedule.item_id.in_(item_ids))
    await session.execute(delete(CaregiverAlert).where(CaregiverAlert.profile_id.in_(profile_ids)))
    await session.execute(delete(CaregiverAlert).where(CaregiverAlert.grantee_user_id == user.id))
    await session.execute(delete(ProfileAccess).where(ProfileAccess.profile_id.in_(profile_ids)))
    await session.execute(delete(ProfileAccess).where(ProfileAccess.grantee_user_id == user.id))
    extraction_ids = {
        str(value)
        for value in (
            await session.execute(select(Extraction.id).where(Extraction.user_id == user.id))
        )
        .scalars()
        .all()
    }
    if extraction_ids:
        jobs = (await session.execute(select(Job))).scalars().all()
        for job in jobs:
            if str(job.payload.get("extraction_id")) in extraction_ids:
                await session.delete(job)
        await session.flush()
    await session.execute(delete(Extraction).where(Extraction.user_id == user.id))
    await session.execute(delete(Followup).where(Followup.profile_id.in_(profile_ids)))
    await session.execute(delete(DoseLog).where(DoseLog.schedule_id.in_(schedule_ids)))
    await session.execute(delete(DoseSchedule).where(DoseSchedule.item_id.in_(item_ids)))
    await session.execute(
        delete(PrescriptionItem).where(PrescriptionItem.prescription_id.in_(prescription_ids))
    )
    await session.execute(delete(Prescription).where(Prescription.profile_id.in_(profile_ids)))
    await session.execute(delete(Document).where(Document.profile_id.in_(profile_ids)))
    await session.execute(delete(Vital).where(Vital.profile_id.in_(profile_ids)))
    await session.execute(delete(Consent).where(Consent.user_id == user.id))
    await session.execute(delete(Profile).where(Profile.owner_user_id == user.id))
    user.phone = None
    user.deleted_at = datetime.now(UTC)
    await session.flush()
    await auth_admin.delete_user(user.id)
    return len(paths)

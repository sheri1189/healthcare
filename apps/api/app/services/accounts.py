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
from app.models.clinic import (
    Appointment,
    Clinic,
    ClinicianAlert,
    ClinicStaff,
    PlanSitting,
    PriceItem,
    Professional,
    QueueToken,
    ToothRecord,
    TreatmentPlan,
    Visit,
)
from app.models.consent import Consent
from app.models.document import Document
from app.models.extraction import Extraction
from app.models.followup import Followup
from app.models.job import Job
from app.models.medicine import DoseLog, DoseSchedule, Prescription, PrescriptionItem
from app.models.network import (
    AlertReport,
    BloodRequest,
    Donor,
    DonorBlock,
    DonorReport,
    PharmacistReview,
)
from app.models.profile import Profile
from app.models.push import PushToken
from app.models.student import MatchRequest, StudentCase, StudentProfile, SupervisorCollege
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

EXPORT_VERSION = 5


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
    appointments = list(
        (await session.execute(select(Appointment).where(Appointment.profile_id.in_(profile_ids))))
        .scalars()
        .all()
    )
    visits = list(
        (await session.execute(select(Visit).where(Visit.profile_id.in_(profile_ids))))
        .scalars()
        .all()
    )
    tooth_records = list(
        (await session.execute(select(ToothRecord).where(ToothRecord.profile_id.in_(profile_ids))))
        .scalars()
        .all()
    )
    plans = list(
        (
            await session.execute(
                select(TreatmentPlan).where(TreatmentPlan.profile_id.in_(profile_ids))
            )
        )
        .scalars()
        .all()
    )
    professional = (
        await session.execute(select(Professional).where(Professional.user_id == user.id))
    ).scalar_one_or_none()
    clinics = list(
        (
            await session.execute(
                select(Clinic).where(Clinic.owner_id == user.id, Clinic.deleted_at.is_(None))
            )
        )
        .scalars()
        .all()
    )
    pharmacist_reviews = list(
        (
            await session.execute(
                select(PharmacistReview).where(PharmacistReview.pharmacist_id == user.id)
            )
        )
        .scalars()
        .all()
    )
    alert_reports = list(
        (await session.execute(select(AlertReport).where(AlertReport.user_id == user.id)))
        .scalars()
        .all()
    )
    donor = (
        await session.execute(select(Donor).where(Donor.user_id == user.id))
    ).scalar_one_or_none()
    blood_requests = list(
        (
            await session.execute(
                select(BloodRequest).where(
                    (BloodRequest.requester_id == user.id) | (BloodRequest.donor_id == user.id)
                )
            )
        )
        .scalars()
        .all()
    )
    donor_blocks = list(
        (
            await session.execute(
                select(DonorBlock)
                .where(DonorBlock.blocker_id == user.id)
                .order_by(DonorBlock.created_at)
            )
        )
        .scalars()
        .all()
    )
    donor_reports = list(
        (
            await session.execute(
                select(DonorReport)
                .where(DonorReport.reporter_id == user.id)
                .order_by(DonorReport.created_at)
            )
        )
        .scalars()
        .all()
    )
    student_profile = (
        await session.execute(select(StudentProfile).where(StudentProfile.user_id == user.id))
    ).scalar_one_or_none()
    student_cases = list(
        (
            await session.execute(
                select(StudentCase).where(
                    StudentCase.student_id == user.id, StudentCase.deleted_at.is_(None)
                )
            )
        )
        .scalars()
        .all()
    )
    match_requests = list(
        (
            await session.execute(
                select(MatchRequest).where(
                    (MatchRequest.patient_user_id == user.id)
                    | (MatchRequest.student_id == user.id)
                    | (MatchRequest.supervisor_id == user.id),
                    MatchRequest.deleted_at.is_(None),
                )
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
        "appointments": [
            {
                "clinic_id": item.clinic_id,
                "profile_id": item.profile_id,
                "professional_id": item.professional_id,
                "starts_at": aware(item.starts_at),
                "status": item.status,
                "reason": item.reason,
            }
            for item in appointments
        ],
        "visits": [
            {
                "profile_id": item.profile_id,
                "professional_id": item.professional_id,
                "clinic_id": item.clinic_id,
                "date": item.date,
                "type": item.type,
                "notes": item.notes,
                "followup_on": item.followup_on,
            }
            for item in visits
        ],
        "tooth_records": [
            {
                "profile_id": item.profile_id,
                "tooth_fdi": item.tooth_fdi,
                "surface": item.surface,
                "condition": item.condition,
                "procedure": item.procedure,
                "status": item.status,
                "recorded_on": item.recorded_on,
            }
            for item in tooth_records
        ],
        "treatment_plans": [
            {
                "id": item.id,
                "profile_id": item.profile_id,
                "title": item.title,
                "estimate": item.estimate,
                "status": item.status,
            }
            for item in plans
        ],
        "professional": (
            {
                "type": professional.type,
                "registration_no": professional.registration_no,
                "council": professional.council,
                "status": professional.status,
            }
            if professional is not None
            else None
        ),
        "clinics": [
            {"id": item.id, "name": item.name, "type": item.type, "city": item.city}
            for item in clinics
        ],
        "pharmacist_reviews": [
            {
                "prescription_id": item.prescription_id,
                "decision": item.decision,
                "changes": item.changes_json,
                "note": item.note,
                "reviewed_at": aware(item.reviewed_at),
            }
            for item in pharmacist_reviews
        ],
        "alert_reports": [
            {
                "product": item.product,
                "batch": item.batch,
                "city": item.city,
                "note": item.note,
                "status": item.status,
                "created_at": aware(item.created_at),
            }
            for item in alert_reports
        ],
        "donor": (
            {
                "blood_group": donor.blood_group,
                "city": donor.city,
                "last_donated_on": donor.last_donated_on,
                "available": donor.available,
            }
            if donor is not None
            else None
        ),
        "blood_requests": [
            {
                "role": "requester" if item.requester_id == user.id else "donor",
                "blood_group": item.blood_group,
                "city": item.city,
                "hospital": item.hospital,
                "status": item.status,
                "created_at": aware(item.created_at),
            }
            for item in blood_requests
        ],
        "donor_blocks": [
            {"blocked_id": item.blocked_id, "created_at": aware(item.created_at)}
            for item in donor_blocks
        ],
        "donor_reports": [
            {
                "reported_id": item.reported_id,
                "reason": item.reason,
                "status": item.status,
                "created_at": aware(item.created_at),
            }
            for item in donor_reports
        ],
        "student_profile": (
            {"college_id": student_profile.college_id, "year": student_profile.year}
            if student_profile is not None
            else None
        ),
        "student_cases": [
            {
                "requirement_id": item.requirement_id,
                "anonymized_ref": item.anonymized_ref,
                "date": item.date,
                "status": item.status,
                "supervisor_id": item.supervisor_id,
                "remarks": item.remarks,
            }
            for item in student_cases
        ],
        "match_requests": [
            {
                "role": (
                    "patient"
                    if item.patient_user_id == user.id
                    else "student"
                    if item.student_id == user.id
                    else "supervisor"
                ),
                "procedure": item.procedure,
                "city": item.city,
                "college_id": item.college_id,
                "status": item.status,
                "created_at": aware(item.created_at),
            }
            for item in match_requests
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
    await session.execute(
        delete(PharmacistReview).where(PharmacistReview.prescription_id.in_(prescription_ids))
    )
    await session.execute(delete(Prescription).where(Prescription.profile_id.in_(profile_ids)))
    await session.execute(delete(Document).where(Document.profile_id.in_(profile_ids)))
    await session.execute(delete(Vital).where(Vital.profile_id.in_(profile_ids)))
    plan_ids = select(TreatmentPlan.id).where(TreatmentPlan.profile_id.in_(profile_ids))
    await session.execute(delete(PlanSitting).where(PlanSitting.plan_id.in_(plan_ids)))
    await session.execute(delete(TreatmentPlan).where(TreatmentPlan.profile_id.in_(profile_ids)))
    await session.execute(delete(ToothRecord).where(ToothRecord.profile_id.in_(profile_ids)))
    await session.execute(delete(ClinicianAlert).where(ClinicianAlert.profile_id.in_(profile_ids)))
    await session.execute(delete(QueueToken).where(QueueToken.profile_id.in_(profile_ids)))
    await session.execute(delete(Appointment).where(Appointment.profile_id.in_(profile_ids)))
    await session.execute(delete(Visit).where(Visit.profile_id.in_(profile_ids)))
    professional = (
        await session.execute(select(Professional).where(Professional.user_id == user.id))
    ).scalar_one_or_none()
    if professional is not None:
        await session.execute(
            delete(ClinicianAlert).where(ClinicianAlert.professional_id == professional.id)
        )
        await session.execute(
            delete(TreatmentPlan).where(TreatmentPlan.professional_id == professional.id)
        )
        await session.execute(delete(Visit).where(Visit.professional_id == professional.id))
        await session.delete(professional)
    clinic_ids = select(Clinic.id).where(Clinic.owner_id == user.id)
    await session.execute(delete(PriceItem).where(PriceItem.clinic_id.in_(clinic_ids)))
    await session.execute(delete(ClinicStaff).where(ClinicStaff.clinic_id.in_(clinic_ids)))
    await session.execute(delete(ClinicStaff).where(ClinicStaff.user_id == user.id))
    await session.execute(delete(Clinic).where(Clinic.owner_id == user.id))
    await session.execute(delete(PharmacistReview).where(PharmacistReview.pharmacist_id == user.id))
    await session.execute(delete(AlertReport).where(AlertReport.user_id == user.id))
    await session.execute(delete(BloodRequest).where(BloodRequest.requester_id == user.id))
    await session.execute(delete(BloodRequest).where(BloodRequest.donor_id == user.id))
    await session.execute(delete(Donor).where(Donor.user_id == user.id))
    await session.execute(delete(DonorBlock).where(DonorBlock.blocker_id == user.id))
    await session.execute(delete(DonorBlock).where(DonorBlock.blocked_id == user.id))
    await session.execute(delete(DonorReport).where(DonorReport.reporter_id == user.id))
    await session.execute(delete(DonorReport).where(DonorReport.reported_id == user.id))
    await session.execute(delete(MatchRequest).where(MatchRequest.patient_user_id == user.id))
    await session.execute(delete(MatchRequest).where(MatchRequest.student_id == user.id))
    await session.execute(delete(MatchRequest).where(MatchRequest.supervisor_id == user.id))
    await session.execute(delete(StudentCase).where(StudentCase.student_id == user.id))
    await session.execute(delete(StudentCase).where(StudentCase.supervisor_id == user.id))
    await session.execute(delete(StudentProfile).where(StudentProfile.user_id == user.id))
    await session.execute(delete(SupervisorCollege).where(SupervisorCollege.user_id == user.id))
    await session.execute(delete(PushToken).where(PushToken.user_id == user.id))
    await session.execute(delete(Consent).where(Consent.user_id == user.id))
    await session.execute(delete(Profile).where(Profile.owner_user_id == user.id))
    user.phone = None
    user.deleted_at = datetime.now(UTC)
    await session.flush()
    await auth_admin.delete_user(user.id)
    return len(paths)

import argparse
import asyncio
import contextlib
import os
import sys
from uuid import UUID

from sqlalchemy import Select, delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_sessionmaker
from app.core.supabase import get_admin_client
from app.models.clinic import Clinic, ClinicStaff, PriceItem, Professional, TreatmentPlan
from app.models.document import Document
from app.models.medicine import Prescription
from app.models.profile import Profile
from app.models.reference import MedicineRef
from app.models.user import User
from app.services.accounts import erase_account, get_auth_admin
from app.services.storage import get_file_store

SEED_EMAIL_SUFFIX = "@example.com"
DEMO_CLINIC_NAME = "Demo Dental Clinic"
DEMO_REGISTRATION_PREFIX = "DEMO-"
CONFIRM_ENV = "REMOVE_DEMO_DATA"


async def find_seed_auth_user_ids() -> list[UUID]:
    client = get_admin_client()

    def collect() -> list[UUID]:
        found: list[UUID] = []
        page = 1
        while True:
            users = client.auth.admin.list_users(page=page, per_page=200)
            if not users:
                return found
            for user in users:
                email = (user.email or "").lower()
                if email.endswith(SEED_EMAIL_SUFFIX):
                    found.append(UUID(str(user.id)))
            if len(users) < 200:
                return found
            page += 1

    return await asyncio.to_thread(collect)


async def inventory(session: AsyncSession, seed_user_ids: list[UUID]) -> dict[str, int]:
    async def count(statement: Select[int]) -> int:
        return int((await session.execute(statement)).scalar_one())

    return {
        "seed_auth_users": len(seed_user_ids),
        "seed_app_users": await count(
            select(func.count()).select_from(User).where(User.id.in_(seed_user_ids))
        )
        if seed_user_ids
        else 0,
        "demo_profiles": await count(
            select(func.count()).select_from(Profile).where(Profile.name.like("% Demo"))
        ),
        "demo_clinics": await count(
            select(func.count()).select_from(Clinic).where(Clinic.name == DEMO_CLINIC_NAME)
        ),
        "demo_professionals": await count(
            select(func.count())
            .select_from(Professional)
            .where(Professional.registration_no.like(f"{DEMO_REGISTRATION_PREFIX}%"))
        ),
        "demo_treatment_plans": await count(
            select(func.count())
            .select_from(TreatmentPlan)
            .where(TreatmentPlan.title.like("Demo %"))
        ),
        "sample_documents": await count(
            select(func.count()).select_from(Document).where(Document.is_sample.is_(True))
        ),
        "sample_prescriptions": await count(
            select(func.count())
            .select_from(Prescription)
            .join(Document, Prescription.document_id == Document.id)
            .where(Document.is_sample.is_(True))
        ),
        "sample_medicines": await count(
            select(func.count()).select_from(MedicineRef).where(MedicineRef.source == "sample")
        ),
    }


async def remove(session: AsyncSession, seed_user_ids: list[UUID]) -> dict[str, int]:
    store = get_file_store()
    sample_documents = (
        (await session.execute(select(Document).where(Document.is_sample.is_(True))))
        .scalars()
        .all()
    )
    sample_ids = [document.id for document in sample_documents]
    removed_prescriptions = 0
    if sample_ids:
        result = await session.execute(
            delete(Prescription).where(Prescription.document_id.in_(sample_ids))
        )
        removed_prescriptions = int(getattr(result, "rowcount", 0) or 0)
        await session.execute(delete(Document).where(Document.id.in_(sample_ids)))
    for document in sample_documents:
        with contextlib.suppress(Exception):
            await store.remove(document.file_path)
    demo_clinics = (
        (await session.execute(select(Clinic).where(Clinic.name == DEMO_CLINIC_NAME)))
        .scalars()
        .all()
    )
    for clinic in demo_clinics:
        await session.execute(delete(PriceItem).where(PriceItem.clinic_id == clinic.id))
        await session.execute(delete(ClinicStaff).where(ClinicStaff.clinic_id == clinic.id))
        await session.delete(clinic)
    await session.execute(delete(TreatmentPlan).where(TreatmentPlan.title.like("Demo %")))
    demo_professionals = (
        (
            await session.execute(
                select(Professional).where(
                    Professional.registration_no.like(f"{DEMO_REGISTRATION_PREFIX}%")
                )
            )
        )
        .scalars()
        .all()
    )
    demo_user_ids = [professional.user_id for professional in demo_professionals]
    for professional in demo_professionals:
        await session.delete(professional)
    result = await session.execute(delete(MedicineRef).where(MedicineRef.source == "sample"))
    removed_medicines = int(getattr(result, "rowcount", 0) or 0)
    await session.commit()
    auth_admin = get_auth_admin()
    erased = 0
    for user_id in [*seed_user_ids, *demo_user_ids]:
        user = await session.get(User, user_id)
        if user is not None:
            await erase_account(session, store, auth_admin, user)
            erased += 1
    return {
        "sample_documents": len(sample_documents),
        "sample_prescriptions": removed_prescriptions,
        "demo_clinics": len(demo_clinics),
        "demo_professionals": len(demo_professionals),
        "sample_medicines": removed_medicines,
        "erased_users": erased,
    }


def confirmed(arguments: argparse.Namespace) -> bool:
    return bool(arguments.confirm) and os.environ.get(CONFIRM_ENV) == "1"


async def run(arguments: argparse.Namespace) -> int:
    seed_user_ids = await find_seed_auth_user_ids()
    factory = get_sessionmaker()
    async with factory() as session:
        found = await inventory(session, seed_user_ids)
        for name, value in found.items():
            sys.stdout.write(f"{name}: {value}\n")
        if not confirmed(arguments):
            sys.stdout.write(
                "Dry run only. Nothing was deleted. To remove, set "
                f"{CONFIRM_ENV}=1 and pass --confirm after owner approval.\n"
            )
            return 0
        removed = await remove(session, seed_user_ids)
        for name, value in removed.items():
            sys.stdout.write(f"removed {name}: {value}\n")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Inventory or remove demo and seed data")
    parser.add_argument("--confirm", action="store_true")
    return asyncio.run(run(parser.parse_args()))


if __name__ == "__main__":
    raise SystemExit(main())

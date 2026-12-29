import argparse
import asyncio
import random
import secrets
import sys
from datetime import UTC, date, datetime, time, timedelta
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_sessionmaker
from app.core.supabase import get_admin_client
from app.models.clinic import (
    Clinic,
    ClinicStaff,
    PlanSitting,
    PriceItem,
    Professional,
    TreatmentPlan,
)
from app.models.consent import Consent
from app.models.medicine import DoseLog, DoseSchedule, Prescription, PrescriptionItem
from app.models.profile import Profile
from app.models.user import User
from app.models.vital import VITAL_UNITS, Vital
from app.schemas.medicine import ItemFields
from app.services.dosing import karachi_today, local_to_utc, occurrences
from app.services.medicines import build_item, build_schedule

SEED_EMAIL = "seed.patient@example.com"
SEED_DAYS = 14
SEED_RANDOM = 20260101

CONSENT_VERSION = "1"
CONSENT_TYPES = ("terms", "privacy", "upload_documents")

MEDICINES: tuple[ItemFields, ...] = (
    ItemFields(
        name="Samplecillin",
        strength="500 mg",
        frequency="twice_daily",
        times=["08:00", "20:00"],
        timing="after_food",
        duration_days=None,
    ),
    ItemFields(
        name="Demovit",
        strength="1 tablet",
        frequency="once_daily",
        times=["09:00"],
        timing="with_food",
        duration_days=None,
    ),
)


async def create_auth_user(email: str) -> tuple[UUID, str | None]:
    client = get_admin_client()

    def find() -> UUID | None:
        page = 1
        while True:
            users = client.auth.admin.list_users(page=page, per_page=200)
            if not users:
                return None
            for user in users:
                if user.email == email:
                    return UUID(str(user.id))
            if len(users) < 200:
                return None
            page += 1

    existing = await asyncio.to_thread(find)
    if existing is not None:
        return existing, None
    password = secrets.token_urlsafe(12)

    def create() -> UUID:
        response = client.auth.admin.create_user(
            {"email": email, "password": password, "email_confirm": True}
        )
        return UUID(str(response.user.id))

    return await asyncio.to_thread(create), password


async def seed_patient(
    session: AsyncSession, user_id: UUID, today: date | None = None
) -> dict[str, int]:
    day = today or karachi_today()
    existing = await session.get(User, user_id)
    if existing is not None and existing.deleted_at is None:
        has_profiles = (
            await session.execute(select(Profile.id).where(Profile.owner_user_id == user_id))
        ).first()
        if has_profiles is not None:
            return {"created": 0}
    now = datetime.now(UTC)
    if existing is None:
        session.add(
            User(
                id=user_id,
                role="patient",
                language="en",
                theme="system",
                status="active",
                age_confirmed_at=now,
            )
        )
        await session.flush()
    own = Profile(
        owner_user_id=user_id,
        name="Ayesha Demo",
        relation="self",
        birth_date=date(1990, 5, 17),
        sex="female",
        blood_group="O+",
        allergies=["Dust"],
        conditions=[],
        emergency_contacts=[{"name": "Bilal Demo", "phone": "+92 300 0000000"}],
    )
    parent = Profile(
        owner_user_id=user_id,
        name="Bashir Demo",
        relation="parent",
        birth_date=date(1958, 2, 3),
        sex="male",
        blood_group="B+",
        allergies=[],
        conditions=["Hypertension"],
        emergency_contacts=[{"name": "Ayesha Demo", "phone": "+92 300 0000001"}],
    )
    session.add_all([own, parent])
    await session.flush()
    for consent_type in CONSENT_TYPES:
        session.add(
            Consent(
                user_id=user_id,
                profile_id=None,
                type=consent_type,
                version=CONSENT_VERSION,
                granted_at=now,
            )
        )
    start = day - timedelta(days=SEED_DAYS - 1)
    prescription = Prescription(
        profile_id=parent.id, source="manual", verification_status="unverified"
    )
    session.add(prescription)
    await session.flush()
    schedules: list[tuple[DoseSchedule, PrescriptionItem]] = []
    for fields in MEDICINES:
        item = build_item(prescription.id, fields, now)
        session.add(item)
        await session.flush()
        schedule = build_schedule(item.id, fields.model_copy(update={"start_date": start}), day)
        session.add(schedule)
        await session.flush()
        schedules.append((schedule, item))
    generator = random.Random(SEED_RANDOM)
    logged = 0
    cutoff = now - timedelta(hours=3)
    for schedule, item in schedules:
        due_times = occurrences(
            frequency=item.frequency,
            times=list(schedule.times),
            interval_hours=item.interval_hours,
            weekday=item.weekday,
            start_date=schedule.start_date,
            end_date=schedule.end_date,
            from_utc=local_to_utc(start, time(0, 0)),
            to_utc=local_to_utc(day + timedelta(days=1), time(0, 0)),
        )
        for due in due_times:
            if due > cutoff:
                continue
            roll = generator.random()
            if roll > 0.9:
                continue
            session.add(
                DoseLog(
                    schedule_id=schedule.id,
                    due_at=due,
                    status="skipped" if roll > 0.82 else "taken",
                    acted_at=due + timedelta(minutes=generator.randint(2, 40)),
                    client_id=uuid4(),
                )
            )
            logged += 1
    vitals = 0
    for offset in range(SEED_DAYS):
        moment = local_to_utc(start + timedelta(days=offset), time(8, 30))
        if moment > now:
            continue
        systolic = 128 + generator.randint(-8, 10)
        session.add(
            Vital(
                profile_id=parent.id,
                type="blood_pressure",
                value_1=float(systolic),
                value_2=float(systolic - 40 - generator.randint(0, 6)),
                unit=VITAL_UNITS["blood_pressure"],
                measured_at=moment,
            )
        )
        vitals += 1
        if offset % 2 == 0:
            session.add(
                Vital(
                    profile_id=parent.id,
                    type="sugar",
                    value_1=float(105 + generator.randint(-10, 25)),
                    value_2=None,
                    unit=VITAL_UNITS["sugar"],
                    measured_at=moment,
                )
            )
            vitals += 1
        if offset % 7 == 0:
            session.add(
                Vital(
                    profile_id=own.id,
                    type="weight",
                    value_1=round(62.0 + generator.uniform(-0.6, 0.6), 1),
                    value_2=None,
                    unit=VITAL_UNITS["weight"],
                    measured_at=moment,
                )
            )
            vitals += 1
    dentist_id = uuid4()
    session.add(
        User(
            id=dentist_id,
            role="dentist",
            language="en",
            theme="system",
            status="active",
            age_confirmed_at=now,
        )
    )
    await session.flush()
    professional = Professional(
        user_id=dentist_id,
        type="dentist",
        registration_no="DEMO-DENTIST-001",
        council="Demo Council",
        status="verified",
        verified_at=now,
    )
    session.add(professional)
    await session.flush()
    clinic = Clinic(
        owner_id=dentist_id,
        name="Demo Dental Clinic",
        type="dental",
        city="Lahore",
        address="1 Demo Road",
        timings={"mon_sat": "10:00-20:00"},
        phone="+92 300 0000002",
        is_teaching=False,
    )
    session.add(clinic)
    await session.flush()
    session.add(ClinicStaff(clinic_id=clinic.id, user_id=dentist_id, role="owner"))
    session.add(
        PriceItem(
            clinic_id=clinic.id,
            name="Demo consultation",
            category="general",
            min_price=1000,
            max_price=2000,
            updated_on=day,
        )
    )
    plan = TreatmentPlan(
        profile_id=own.id,
        professional_id=professional.id,
        title="Demo treatment plan",
        estimate=15000,
        status="active",
    )
    session.add(plan)
    await session.flush()
    session.add(
        PlanSitting(
            plan_id=plan.id,
            sequence=1,
            scheduled_at=now + timedelta(days=7),
            procedure="Demo filling",
            teeth=[16],
            status="scheduled",
        )
    )
    await session.commit()
    return {"created": 1, "dose_logs": logged, "vitals": vitals, "clinics": 1, "dental_plans": 1}


async def run() -> int:
    parser = argparse.ArgumentParser(description="Seed synthetic demo data into the dev project")
    parser.add_argument("--confirm-dev", action="store_true", dest="confirm")
    arguments = parser.parse_args()
    if not arguments.confirm:
        sys.stdout.write("Add --confirm-dev to confirm this is the development project.\n")
        return 2
    user_id, password = await create_auth_user(SEED_EMAIL)
    factory = get_sessionmaker()
    async with factory() as session:
        result = await seed_patient(session, user_id)
    sys.stdout.write(f"Seed user: {SEED_EMAIL}\n")
    if password is not None:
        sys.stdout.write(f"Password (shown once): {password}\n")
    else:
        sys.stdout.write("The auth user already existed, its password is unchanged.\n")
    sys.stdout.write("Nothing new was added.\n" if result["created"] == 0 else f"Added: {result}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(run()))

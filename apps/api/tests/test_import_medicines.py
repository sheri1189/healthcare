from datetime import date
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.models.reference import MedicineRef
from app.scripts.import_medicines import import_rows, parse_csv

HEADER = "brand_name,salt,strength,form,source,verified_on\n"
TODAY = date(2026, 12, 29)


def write_csv(tmp_path: Path, body: str) -> Path:
    path = tmp_path / "medicines.csv"
    path.write_text(HEADER + body, encoding="utf-8")
    return path


async def test_valid_import_and_upsert(
    tmp_path: Path, session_factory: async_sessionmaker[AsyncSession]
) -> None:
    path = write_csv(
        tmp_path,
        "Fictionalin,Fictional salt,10 mg,tablet,Fictional Registry 2026,2026-12-01\n",
    )
    rows, errors = parse_csv(path, TODAY)
    assert errors == []
    async with session_factory() as session:
        assert await import_rows(session, rows, dry_run=False) == 1
    path = write_csv(
        tmp_path,
        "Fictionalin,Updated salt,20 mg,capsule,Fictional Registry 2026,2026-12-20\n",
    )
    rows, errors = parse_csv(path, TODAY)
    assert errors == []
    async with session_factory() as session:
        await import_rows(session, rows, dry_run=False)
        stored = (await session.execute(select(MedicineRef))).scalars().all()
    assert len(stored) == 1
    assert stored[0].salt == "Updated salt"
    assert stored[0].source == "curated"
    assert stored[0].source_name == "Fictional Registry 2026"
    assert stored[0].verified_on == date(2026, 12, 20)


async def test_dry_run_writes_nothing(
    tmp_path: Path, session_factory: async_sessionmaker[AsyncSession]
) -> None:
    path = write_csv(tmp_path, "Fictionalin,Salt,10 mg,tablet,Registry,2026-12-01\n")
    rows, errors = parse_csv(path, TODAY)
    assert errors == []
    async with session_factory() as session:
        await import_rows(session, rows, dry_run=True)
        stored = (await session.execute(select(MedicineRef))).scalars().all()
    assert stored == []


def test_missing_source_and_date_rejected(tmp_path: Path) -> None:
    path = write_csv(tmp_path, "Fictionalin,Salt,10 mg,tablet,,\n")
    rows, errors = parse_csv(path, TODAY)
    assert rows == []
    assert any("source is required" in error for error in errors)
    assert any("verified_on is required" in error for error in errors)


def test_sample_source_and_future_date_rejected(tmp_path: Path) -> None:
    path = write_csv(tmp_path, "Fictionalin,Salt,10 mg,tablet,sample,2027-01-01\n")
    rows, errors = parse_csv(path, TODAY)
    assert rows == []
    assert any("must not be sample" in error for error in errors)
    assert any("future" in error for error in errors)


def test_one_bad_row_rejects_whole_file(tmp_path: Path) -> None:
    path = write_csv(
        tmp_path,
        "Goodin,Salt,10 mg,tablet,Registry,2026-12-01\nBadin,,10 mg,tablet,Registry,2026-12-01\n",
    )
    rows, errors = parse_csv(path, TODAY)
    assert rows == []
    assert errors

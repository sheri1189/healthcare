import argparse
import asyncio
import csv
import sys
from dataclasses import dataclass
from datetime import date
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_sessionmaker
from app.models.reference import MedicineRef
from app.services.dosing import karachi_today
from app.services.duplicates import brand_key

REQUIRED_COLUMNS = ("brand_name", "salt", "strength", "form", "source", "verified_on")


@dataclass(frozen=True)
class MedicineRow:
    brand_name: str
    salt: str
    strength: str | None
    form: str | None
    source: str
    verified_on: date


def parse_csv(path: Path, today: date | None = None) -> tuple[list[MedicineRow], list[str]]:
    moment = today or karachi_today()
    rows: list[MedicineRow] = []
    errors: list[str] = []
    with path.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        fields = [name.strip() for name in (reader.fieldnames or [])]
        missing = [column for column in REQUIRED_COLUMNS if column not in fields]
        if missing:
            return [], [f"missing columns: {', '.join(missing)}"]
        seen: set[str] = set()
        for number, raw in enumerate(reader, start=2):
            values = {key.strip(): (value or "").strip() for key, value in raw.items() if key}
            if not any(values.values()):
                continue
            brand = values.get("brand_name", "")
            salt = values.get("salt", "")
            source = values.get("source", "")
            verified = values.get("verified_on", "")
            if not brand:
                errors.append(f"row {number}: brand_name is required")
            if not salt:
                errors.append(f"row {number}: salt is required")
            if not source:
                errors.append(f"row {number}: source is required")
            elif source.lower() == "sample":
                errors.append(f"row {number}: source must not be sample")
            verified_on: date | None = None
            if not verified:
                errors.append(f"row {number}: verified_on is required")
            else:
                try:
                    verified_on = date.fromisoformat(verified)
                except ValueError:
                    errors.append(f"row {number}: verified_on must be an ISO date")
                else:
                    if verified_on > moment:
                        errors.append(f"row {number}: verified_on must not be in the future")
            key = brand_key(brand)
            if brand and not key:
                errors.append(f"row {number}: brand_name has no usable characters")
            if key and key in seen:
                errors.append(f"row {number}: duplicate brand_name in file")
            seen.add(key)
            if brand and salt and source and source.lower() != "sample" and verified_on is not None:
                rows.append(
                    MedicineRow(
                        brand_name=brand,
                        salt=salt,
                        strength=values.get("strength") or None,
                        form=values.get("form") or None,
                        source=source,
                        verified_on=verified_on,
                    )
                )
    if errors:
        return [], errors
    if not rows:
        return [], ["no medicine rows found"]
    return rows, []


async def import_rows(session: AsyncSession, rows: list[MedicineRow], dry_run: bool) -> int:
    for row in rows:
        key = brand_key(row.brand_name)
        existing = (
            await session.execute(select(MedicineRef).where(MedicineRef.brand_key == key))
        ).scalar_one_or_none()
        if existing is None:
            session.add(
                MedicineRef(
                    brand_name=row.brand_name,
                    brand_key=key,
                    salt=row.salt,
                    strength=row.strength,
                    form=row.form,
                    source="curated",
                    source_name=row.source,
                    verified_on=row.verified_on,
                )
            )
        else:
            existing.brand_name = row.brand_name
            existing.salt = row.salt
            existing.strength = row.strength
            existing.form = row.form
            existing.source = "curated"
            existing.source_name = row.source
            existing.verified_on = row.verified_on
    if dry_run:
        await session.rollback()
    else:
        await session.commit()
    return len(rows)


async def run(path: Path, dry_run: bool) -> int:
    rows, errors = parse_csv(path)
    if errors:
        for error in errors:
            print(error, file=sys.stderr)
        return 1
    async with get_sessionmaker()() as session:
        count = await import_rows(session, rows, dry_run)
    print(f"{'would import' if dry_run else 'imported'} {count} medicines")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Import curated medicines from CSV")
    parser.add_argument("csv", type=Path)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    return asyncio.run(run(args.csv, args.dry_run))


if __name__ == "__main__":
    raise SystemExit(main())

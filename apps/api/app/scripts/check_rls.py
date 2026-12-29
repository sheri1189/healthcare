import asyncio
import sys

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

from app.core.config import get_settings


async def run() -> int:
    engine = create_async_engine(get_settings().database_url)
    try:
        async with engine.connect() as connection:
            rows = (
                await connection.execute(
                    text(
                        "select tablename, rowsecurity from pg_tables "
                        "where schemaname = 'public' order by tablename"
                    )
                )
            ).all()
            policies = (
                await connection.execute(
                    text("select count(*) from pg_policies where schemaname = 'public'")
                )
            ).scalar_one()
    finally:
        await engine.dispose()
    missing = [name for name, enabled in rows if not enabled]
    print(f"public tables {len(rows)} without RLS {len(missing)} policies {policies}")
    for name in missing:
        print(f"missing RLS: {name}")
    return 1 if missing or policies else 0


def main() -> int:
    return asyncio.run(run())


if __name__ == "__main__":
    sys.exit(main())

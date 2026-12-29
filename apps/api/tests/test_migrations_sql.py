import os
import re
import subprocess
import sys
from pathlib import Path


def test_offline_migration_sql_enables_rls_on_every_table() -> None:
    env = dict(os.environ)
    env["DATABASE_URL"] = "postgresql+asyncpg://user:pass@localhost/shifora"
    result = subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head", "--sql"],
        cwd=Path(__file__).resolve().parents[1],
        env=env,
        capture_output=True,
        text=True,
        timeout=120,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    sql = result.stdout
    created = re.findall(r"CREATE TABLE (?:IF NOT EXISTS )?(\w+)", sql, re.IGNORECASE)
    rls = re.findall(
        r"ALTER TABLE (?:ONLY )?(?:public\.)?(\w+) ENABLE ROW LEVEL SECURITY", sql, re.IGNORECASE
    )
    assert created, "no tables in migration SQL"
    assert sorted(set(created)) == sorted(set(rls)), (
        f"tables without RLS: {sorted(set(created) - set(rls))}"
    )
    assert "CREATE POLICY" not in sql.upper()

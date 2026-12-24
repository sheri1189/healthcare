"""replace supported languages

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-24
"""
from collections.abc import Sequence

from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

NEW_LANGUAGES = "language in ('en', 'de', 'ar', 'fr', 'es', 'tr')"
OLD_LANGUAGES = "language in ('en', 'ur', 'pa')"


def upgrade() -> None:
    op.drop_constraint("users_language_check", "users", type_="check")
    op.execute("UPDATE users SET language = 'en' WHERE language NOT IN ('en', 'de', 'ar', 'fr', 'es', 'tr')")
    op.create_check_constraint("users_language_check", "users", NEW_LANGUAGES)


def downgrade() -> None:
    op.drop_constraint("users_language_check", "users", type_="check")
    op.execute("UPDATE users SET language = 'en' WHERE language NOT IN ('en', 'ur', 'pa')")
    op.create_check_constraint("users_language_check", "users", OLD_LANGUAGES)

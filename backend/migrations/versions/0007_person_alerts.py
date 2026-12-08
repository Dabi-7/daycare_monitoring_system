"""person count alert settings

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-08
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("alert_settings", sa.Column("expected_persons", sa.Integer()))
    op.add_column("alert_settings", sa.Column("person_alerts", sa.Boolean(), nullable=False,
                                              server_default=sa.true()))


def downgrade() -> None:
    op.drop_column("alert_settings", "person_alerts")
    op.drop_column("alert_settings", "expected_persons")

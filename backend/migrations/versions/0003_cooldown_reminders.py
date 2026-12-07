"""alert cooldown and reminders

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-07
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("alerts", sa.Column("reminder_count", sa.Integer(), nullable=False,
                                      server_default="0"))
    op.add_column("alert_settings", sa.Column("cooldown_minutes", sa.Integer(), nullable=False,
                                              server_default="5"))
    op.add_column("alert_settings", sa.Column("reminder_minutes", sa.Integer(), nullable=False,
                                              server_default="5"))
    op.add_column("alert_settings", sa.Column("max_reminders", sa.Integer(), nullable=False,
                                              server_default="3"))


def downgrade() -> None:
    op.drop_column("alert_settings", "max_reminders")
    op.drop_column("alert_settings", "reminder_minutes")
    op.drop_column("alert_settings", "cooldown_minutes")
    op.drop_column("alerts", "reminder_count")

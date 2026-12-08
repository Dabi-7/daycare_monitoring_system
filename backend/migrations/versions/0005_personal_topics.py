"""personal ntfy topics

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-08
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("ntfy_topic", sa.String(100)))
    op.create_unique_constraint("uq_users_ntfy_topic", "users", ["ntfy_topic"])
    op.add_column("notifications", sa.Column("user_id", sa.Integer()))
    op.create_foreign_key("fk_notifications_user_id", "notifications", "users", ["user_id"], ["id"],
                          ondelete="SET NULL")


def downgrade() -> None:
    op.drop_constraint("fk_notifications_user_id", "notifications", type_="foreignkey")
    op.drop_column("notifications", "user_id")
    op.drop_constraint("uq_users_ntfy_topic", "users", type_="unique")
    op.drop_column("users", "ntfy_topic")

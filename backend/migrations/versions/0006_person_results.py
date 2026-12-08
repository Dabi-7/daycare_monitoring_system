"""person count results

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-08
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "person_results",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("job_id", sa.Integer(), sa.ForeignKey("jobs.id", ondelete="CASCADE"),
                  nullable=False, unique=True),
        sa.Column("persons_median", sa.Integer(), nullable=False),
        sa.Column("persons_min", sa.Integer(), nullable=False),
        sa.Column("persons_max", sa.Integer(), nullable=False),
        sa.Column("persons_final", sa.Integer(), nullable=False),
        sa.Column("duration_sec", sa.Float(), nullable=False),
        sa.Column("frames_analysed", sa.Integer(), nullable=False),
        sa.Column("processing_sec", sa.Float(), nullable=False),
        sa.Column("annotated_video_path", sa.String(500)),
        sa.Column("timeline", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("person_results")

"""JLPT Hub: target level JLPT di user_settings

Hanya MENAMBAH satu kolom nullable. Tidak ada data lama yang diubah.
Rollback: alembic downgrade d4f6a8b0c2e3.

Revision ID: e5a7c9d1f3b4
Revises: d4f6a8b0c2e3
Create Date: 2026-12-20 13:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = 'e5a7c9d1f3b4'
down_revision: Union[str, Sequence[str], None] = 'd4f6a8b0c2e3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('user_settings', sa.Column('target_jlpt_level', sa.SmallInteger(), nullable=True))
    op.create_check_constraint('ck_user_settings_target_jlpt_level_range', 'user_settings',
                               'target_jlpt_level IS NULL OR target_jlpt_level BETWEEN 1 AND 5')


def downgrade() -> None:
    op.drop_constraint('ck_user_settings_target_jlpt_level_range', 'user_settings', type_='check')
    op.drop_column('user_settings', 'target_jlpt_level')

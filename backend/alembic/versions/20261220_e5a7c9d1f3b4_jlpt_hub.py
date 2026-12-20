"""JLPT Hub: target level JLPT di user_settings + tabel jadwal ujian jlpt_exam_sessions

Hanya MENAMBAH satu kolom nullable dan satu tabel baru. Tidak ada data lama yang diubah.
Rollback: alembic downgrade d4f6a8b0c2e3.

Revision ID: e5a7c9d1f3b4
Revises: d4f6a8b0c2e3
Create Date: 2026-12-20 13:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'e5a7c9d1f3b4'
down_revision: Union[str, Sequence[str], None] = 'd4f6a8b0c2e3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('user_settings', sa.Column('target_jlpt_level', sa.SmallInteger(), nullable=True))
    op.create_check_constraint('ck_user_settings_target_jlpt_level_range', 'user_settings',
                               'target_jlpt_level IS NULL OR target_jlpt_level BETWEEN 1 AND 5')
    op.create_table(
        'jlpt_exam_sessions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('exam_date', sa.Date(), nullable=False),
        sa.Column('label', sa.String(120), nullable=False),
        sa.Column('levels', postgresql.ARRAY(sa.SmallInteger()), nullable=False),
        sa.Column('source_url', sa.String(500)),
        sa.Column('note', sa.String(300)),
        sa.Column('created_by', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='SET NULL')),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index('ix_jlpt_exam_sessions_exam_date', 'jlpt_exam_sessions', ['exam_date'])


def downgrade() -> None:
    op.drop_index('ix_jlpt_exam_sessions_exam_date', table_name='jlpt_exam_sessions')
    op.drop_table('jlpt_exam_sessions')
    op.drop_constraint('ck_user_settings_target_jlpt_level_range', 'user_settings', type_='check')
    op.drop_column('user_settings', 'target_jlpt_level')

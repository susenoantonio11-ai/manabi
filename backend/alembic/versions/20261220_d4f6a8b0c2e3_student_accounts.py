"""student portal: tabel student_accounts + sequence nomor Student ID

Hanya MENAMBAH tabel baru dan sequence. Tidak ada data lama yang diubah.
Rollback: alembic downgrade c9e1a3b5d7f2 (menghapus semua Student ID).

Revision ID: d4f6a8b0c2e3
Revises: c9e1a3b5d7f2
Create Date: 2026-12-20 08:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'd4f6a8b0c2e3'
down_revision: Union[str, Sequence[str], None] = 'c9e1a3b5d7f2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE SEQUENCE IF NOT EXISTS student_number_seq START 1")
    op.create_table(
        'student_accounts',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False),
        sa.Column('student_id', sa.String(20), nullable=False),
        sa.Column('full_name', sa.String(120), nullable=False),
        sa.Column('target_level', sa.String(2), nullable=False),
        sa.Column('password_hash', sa.String(255), nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column('last_login_at', sa.DateTime(timezone=True)),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint('user_id', name='uq_student_accounts_user_id'),
        sa.UniqueConstraint('student_id', name='uq_student_accounts_student_id'),
        sa.CheckConstraint("target_level IN ('N5','N4','N3','N2','N1')", name='ck_student_accounts_student_target_level_values'),
    )


def downgrade() -> None:
    op.drop_table('student_accounts')
    op.execute("DROP SEQUENCE IF EXISTS student_number_seq")

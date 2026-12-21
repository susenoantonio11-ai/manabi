"""program selection: tabel program_packages + enrollments, backfill siswa lama

Hanya MENAMBAH tabel baru. Setiap Student ID yang sudah ada mendapat satu enrollment aktif program
"jlpt" (level = target_level) agar siswa lama tidak kehilangan akses. Tidak ada data lama yang diubah.
Rollback: alembic downgrade e5a7c9d1f3b4 (menghapus tabel enrollment dan paket).

Revision ID: f6b8d0e2a4c5
Revises: e5a7c9d1f3b4
Create Date: 2026-12-21 10:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'f6b8d0e2a4c5'
down_revision: Union[str, Sequence[str], None] = 'e5a7c9d1f3b4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'program_packages',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('program', sa.String(32), nullable=False),
        sa.Column('name', sa.String(120), nullable=False),
        sa.Column('duration_days', sa.Integer()),
        sa.Column('price_idr', sa.Integer()),
        sa.Column('facilities', postgresql.JSONB(), server_default='[]', nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default=sa.true(), nullable=False),
        sa.Column('sort_order', sa.Integer(), server_default='0', nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint('price_idr IS NULL OR price_idr >= 0', name='ck_program_packages_price_non_negative'),
        sa.CheckConstraint('duration_days IS NULL OR duration_days > 0', name='ck_program_packages_duration_positive'),
    )
    op.create_index('ix_program_packages_program', 'program_packages', ['program'])
    op.create_table(
        'enrollments',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE',
                  name='fk_enrollments_user_id_users'), nullable=False),
        sa.Column('program', sa.String(32), nullable=False),
        sa.Column('package_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('program_packages.id', ondelete='SET NULL',
                  name='fk_enrollments_package_id_program_packages')),
        sa.Column('level', sa.String(2)),
        sa.Column('status', sa.String(32), nullable=False),
        sa.Column('price_idr', sa.Integer()),
        sa.Column('activated_at', sa.DateTime(timezone=True)),
        sa.Column('expires_at', sa.DateTime(timezone=True)),
        sa.Column('cancelled_at', sa.DateTime(timezone=True)),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("status IN ('pending','payment_pending','active','expired','cancelled')",
                           name='ck_enrollments_enrollment_status'),
        sa.CheckConstraint("level IS NULL OR level IN ('N5','N4','N3','N2','N1')", name='ck_enrollments_level_values'),
    )
    op.create_index('ix_enrollments_user_id', 'enrollments', ['user_id'])
    op.create_index('uq_enrollments_user_program_open', 'enrollments', ['user_id', 'program'], unique=True,
                    postgresql_where=sa.text("status IN ('pending','payment_pending','active')"))
    op.execute("""
        INSERT INTO enrollments (id, user_id, program, level, status, activated_at, created_at, updated_at)
        SELECT gen_random_uuid(), s.user_id, 'jlpt', s.target_level, 'active', s.created_at, now(), now()
        FROM student_accounts s
    """)


def downgrade() -> None:
    op.drop_table('enrollments')
    op.drop_table('program_packages')

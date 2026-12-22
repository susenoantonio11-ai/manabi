"""lesson explainers: naskah video pembahasan Kelas Virtual

Hanya MENAMBAH satu tabel baru, tidak mengubah data lama.
Rollback: alembic downgrade a7c9e1f3b5d6 (menghapus tabel lesson_explainers).

Revision ID: b8d0f2a4c6e7
Revises: a7c9e1f3b5d6
Create Date: 2026-12-22 03:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'b8d0f2a4c6e7'
down_revision: Union[str, Sequence[str], None] = 'a7c9e1f3b5d6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'lesson_explainers',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('target_key', sa.String(160), nullable=False,
                  comment='grammar:<id> | question:<id> | choukai:<id> | kanji:<huruf> | lesson:<id> | article:<id>'),
        sa.Column('title', sa.String(200), nullable=False),
        sa.Column('mode', sa.String(16), nullable=False),
        sa.Column('status', sa.String(16), nullable=False),
        sa.Column('source', postgresql.JSONB(), nullable=False, comment='Salinan materi + soal Question Bank yang dipakai'),
        sa.Column('source_hash', sa.String(64), nullable=False),
        sa.Column('scenes', postgresql.JSONB(), server_default='[]', nullable=False),
        sa.Column('error', sa.Text()),
        sa.Column('model', sa.String(120)),
        sa.Column('tokens_in', sa.Integer(), server_default='0', nullable=False),
        sa.Column('tokens_out', sa.Integer(), server_default='0', nullable=False),
        sa.Column('prompt_version', sa.String(40)),
        sa.Column('created_by', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='SET NULL')),
        sa.Column('reviewed_by', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='SET NULL')),
        sa.Column('reviewed_at', sa.DateTime(timezone=True)),
        sa.Column('review_note', sa.Text()),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("mode IN ('quick', 'steps', 'deep')", name=op.f('ck_lesson_explainers_mode_valid')),
        sa.CheckConstraint("status IN ('generating', 'review', 'approved', 'rejected', 'failed', 'archived')",
                           name=op.f('ck_lesson_explainers_status_valid')),
    )
    op.create_index(op.f('ix_lesson_explainers_target_key'), 'lesson_explainers', ['target_key'])
    op.create_index('uq_lesson_explainers_live', 'lesson_explainers', ['target_key', 'mode'], unique=True,
                    postgresql_where=sa.text("status = 'approved'"))


def downgrade() -> None:
    op.drop_table('lesson_explainers')

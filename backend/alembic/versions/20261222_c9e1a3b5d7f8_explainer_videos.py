"""explainer videos: video avatar (mis. HeyGen) di papan Pembahasan

Hanya MENAMBAH satu tabel baru, tidak mengubah data lama. Rollback: alembic downgrade b8d0f2a4c6e7.

Revision ID: c9e1a3b5d7f8
Revises: b8d0f2a4c6e7
Create Date: 2026-12-22 12:12:01.639761

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'c9e1a3b5d7f8'
down_revision: Union[str, Sequence[str], None] = 'b8d0f2a4c6e7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('explainer_videos',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('target_key', sa.String(length=160), nullable=False, comment='Sama dengan lesson_explainers.target_key'),
    sa.Column('title', sa.String(length=200), nullable=False),
    sa.Column('lang', sa.String(length=2), nullable=False),
    sa.Column('status', sa.String(length=16), nullable=False),
    sa.Column('source', postgresql.JSONB(astext_type=sa.Text()), nullable=False),
    sa.Column('source_hash', sa.String(length=64), nullable=False),
    sa.Column('filename', sa.String(length=255), nullable=False),
    sa.Column('size_bytes', sa.BigInteger(), nullable=False),
    sa.Column('mime_type', sa.String(length=64), nullable=False),
    sa.Column('storage_backend', sa.String(length=16), nullable=False),
    sa.Column('original_key', sa.String(length=512), nullable=True, comment='Kosong selama masih draf naskah'),
    sa.Column('video_key', sa.String(length=512), nullable=True, comment='Hasil proses yang diputar siswa'),
    sa.Column('width', sa.Integer(), nullable=True),
    sa.Column('height', sa.Integer(), nullable=True),
    sa.Column('duration', sa.Float(), nullable=True),
    sa.Column('keyed', sa.Boolean(), server_default=sa.text('false'), nullable=False, comment='Latar sudah dihapus: separuh bawah gambar = topeng transparansi'),
    sa.Column('captions', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False, comment='[{start, end, text, tokens}]'),
    sa.Column('scenes', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False, comment='Bagian papan [{start, kind, ref, focus_option, order, checked}]'),
    sa.Column('script', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False, comment='Naskah per bagian [{kind, ref, focus_option, order, text}]'),
    sa.Column('heard', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False, comment='Hasil dengar mesin [{start, end, text}]'),
    sa.Column('run', sa.Integer(), server_default='0', nullable=False),
    sa.Column('attempts', sa.Integer(), server_default='0', nullable=False),
    sa.Column('progress', sa.Integer(), server_default='0', nullable=False),
    sa.Column('seen_at', sa.DateTime(timezone=True), nullable=True, comment='Kabar terakhir dari worker'),
    sa.Column('error', sa.Text(), nullable=True),
    sa.Column('created_by', sa.UUID(), nullable=True),
    sa.Column('reviewed_by', sa.UUID(), nullable=True),
    sa.Column('reviewed_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.CheckConstraint("lang IN ('id', 'ja', 'en')", name=op.f('ck_explainer_videos_lang_valid')),
    sa.CheckConstraint("status IN ('draft', 'processing', 'review', 'approved', 'rejected', 'failed', 'archived')", name=op.f('ck_explainer_videos_status_valid')),
    sa.ForeignKeyConstraint(['created_by'], ['users.id'], name=op.f('fk_explainer_videos_created_by_users'), ondelete='SET NULL'),
    sa.ForeignKeyConstraint(['reviewed_by'], ['users.id'], name=op.f('fk_explainer_videos_reviewed_by_users'), ondelete='SET NULL'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_explainer_videos')),
    sa.UniqueConstraint('original_key', name=op.f('uq_explainer_videos_original_key'))
    )
    op.create_index(op.f('ix_explainer_videos_target_key'), 'explainer_videos', ['target_key'], unique=False)
    op.create_index('uq_explainer_videos_live', 'explainer_videos', ['target_key', 'lang'], unique=True, postgresql_where=sa.text("status = 'approved'"))


def downgrade() -> None:
    op.drop_index('uq_explainer_videos_live', table_name='explainer_videos', postgresql_where=sa.text("status = 'approved'"))
    op.drop_index(op.f('ix_explainer_videos_target_key'), table_name='explainer_videos')
    op.drop_table('explainer_videos')

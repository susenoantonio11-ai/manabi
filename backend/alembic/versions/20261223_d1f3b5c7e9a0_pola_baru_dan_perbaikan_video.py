"""pola kalimat JFT dari Add Material, dan perbaikan kalimat pada video avatar (docs/70)

Hanya MENAMBAH kolom. Rollback: alembic downgrade c9e1a3b5d7f8.

Revision ID: d1f3b5c7e9a0
Revises: c9e1a3b5d7f8
Create Date: 2026-12-23 01:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = 'd1f3b5c7e9a0'
down_revision: Union[str, Sequence[str], None] = 'c9e1a3b5d7f8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('grammar_patterns', sa.Column('in_jft', sa.Boolean(), server_default=sa.false(), nullable=False,
                                                comment='Tampil juga di kelas Grammar JFT'))
    op.add_column('explainer_videos', sa.Column('parent_id', sa.UUID(), nullable=True, comment='Video yang diperbaiki'))
    op.add_column('explainer_videos', sa.Column('fixes', postgresql.JSONB(astext_type=sa.Text()), server_default='[]', nullable=False,
                                                comment='[{line, action, text, speak, start, end, exact}] terhadap video parent'))
    op.create_foreign_key(op.f('fk_explainer_videos_parent_id_explainer_videos'), 'explainer_videos', 'explainer_videos',
                          ['parent_id'], ['id'], ondelete='SET NULL')


def downgrade() -> None:
    op.drop_constraint(op.f('fk_explainer_videos_parent_id_explainer_videos'), 'explainer_videos', type_='foreignkey')
    op.drop_column('explainer_videos', 'fixes')
    op.drop_column('explainer_videos', 'parent_id')
    op.drop_column('grammar_patterns', 'in_jft')

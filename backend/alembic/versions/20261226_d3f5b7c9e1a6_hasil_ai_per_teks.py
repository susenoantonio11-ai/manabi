"""Hasil AI per teks disimpan permanen: terjemahan dan penjelasan bacaan, terjemahan asal-usul kanji (docs/135)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision = "d3f5b7c9e1a6"
down_revision = "c1e3a5b7d9f4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "ai_text_results",
        sa.Column("key", sa.String(64), primary_key=True, comment="Sidik jari jenis, versi perintah AI, bahasa, dan teksnya"),
        sa.Column("kind", sa.String(32), nullable=False, comment="Tujuan AI, mis. reader_translate"),
        sa.Column("lang", sa.String(8), nullable=False),
        sa.Column("content", JSONB(), nullable=False),
        sa.Column("llm_model", sa.String(64)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("ai_text_results")

"""コツ setiap pola kalimat, tampil ke siswa setelah disetujui (docs/153)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from alembic import op

revision = "c4e6a8d0b2f5"
down_revision = "a2c4e6b8d1f3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "pattern_tips",
        sa.Column("target_key", sa.String(160), primary_key=True, comment="Sama dengan lesson_explainers.target_key"),
        sa.Column("status", sa.String(16), nullable=False, comment="done = isi terakhir sudah tampil ke siswa"),
        sa.Column("content", JSONB(), nullable=False, server_default="{}", comment="Draf {id, en, ja}"),
        sa.Column("live", JSONB(), comment="Isi {id, en, ja} yang dilihat siswa, kosong = belum disetujui"),
        sa.Column("material", JSONB(), comment="Isi pelajaran yang kurikulumnya ada di kode frontend (JFT)"),
        sa.Column("fingerprint", sa.String(64), nullable=False, server_default="", comment="Materi pola saat コツ ditulis"),
        sa.Column("review", JSONB(), nullable=False, server_default="{}", comment="Hasil AI memeriksa ulang: state, problem"),
        sa.Column("by_ai", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("edited", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("error", sa.Text()),
        sa.Column("model", sa.String(64)),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("approved_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("status IN ('queued', 'writing', 'failed', 'ready', 'done')", name="status_valid"),
    )


def downgrade() -> None:
    op.drop_table("pattern_tips")

"""Buku soal terenkripsi dan simulasi JFT (docs/104)."""
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from alembic import op

revision = "e6a8c0d2f4b3"
down_revision = "c4e6a8b0d2f1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "exam_books",
        sa.Column("id", UUID(as_uuid=True), nullable=False),
        sa.Column("owner_id", UUID(as_uuid=True), nullable=False),
        sa.Column("title", sa.String(160), nullable=False),
        sa.Column("program", sa.String(8), nullable=False, server_default="jft"),
        sa.Column("kind", sa.String(8), nullable=False, server_default="pdf",
                  comment="pdf = buku yang dibaca per bagian, pack = paket soal siap pakai (ZIP)"),
        sa.Column("original_filename", sa.String(255), nullable=False),
        sa.Column("size_bytes", sa.BigInteger, nullable=False),
        sa.Column("sha256", sa.String(64)),
        sa.Column("storage_backend", sa.String(16), nullable=False),
        sa.Column("storage_key", sa.String(512), comment="Berkas asli terenkripsi"),
        sa.Column("upload_keys", sa.JSON, nullable=False,
                  comment="Potongan unggahan yang belum dienkripsi, dikosongkan setelah diproses"),
        sa.Column("page_count", sa.Integer),
        sa.Column("folder_id", UUID(as_uuid=True)),
        sa.Column("status", sa.String(16), nullable=False, server_default="preparing", comment="preparing | ready | failed"),
        sa.Column("error_message", sa.String(500)),
        sa.Column("use_ai", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("credits", sa.JSON, nullable=False, server_default="[]",
                  comment="Kredit suara dan gambar yang wajib ditampilkan di ruang simulasi"),
        sa.Column("read_until", sa.Integer, nullable=False, server_default="0",
                  comment="Bagian sampai nomor ini boleh dibaca. 0 = berhenti"),
        sa.Column("rights_confirmed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True),
                  comment="Soal yang sudah disetujui boleh dipakai simulasi siswa sejak waktu ini"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_exam_books"),
        sa.ForeignKeyConstraint(["owner_id"], ["users.id"], name="fk_exam_books_owner_id_users", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["folder_id"], ["media_folders.id"], name="fk_exam_books_folder_id_media_folders",
                                ondelete="SET NULL"),
        sa.UniqueConstraint("owner_id", "sha256", name="uq_exam_books_owner_sha256"),
    )
    op.add_column("documents", sa.Column("exam_book_id", UUID(as_uuid=True)))
    op.add_column("documents", sa.Column("part_no", sa.Integer, comment="Urutan bagian di dalam buku, mulai 1"))
    op.add_column("documents", sa.Column("page_offset", sa.Integer, nullable=False, server_default="0",
                                         comment="Halaman buku sebelum halaman pertama bagian ini"))
    op.create_foreign_key("fk_documents_exam_book_id_exam_books", "documents", "exam_books", ["exam_book_id"], ["id"],
                          ondelete="SET NULL")
    op.create_unique_constraint("uq_documents_exam_book_part", "documents", ["exam_book_id", "part_no"])
    op.add_column("questions", sa.Column("exam_program", sa.String(8)))
    op.add_column("questions", sa.Column("exam_book_id", UUID(as_uuid=True)))
    op.add_column("questions", sa.Column("exam_order", sa.Integer, comment="Urutan soal di dalam paket simulasi"))
    op.add_column("questions", sa.Column("prompt_i18n", JSONB, comment="Instruksi soal per bahasa, mis. {en, id, vi}"))
    op.create_foreign_key("fk_questions_exam_book_id_exam_books", "questions", "exam_books", ["exam_book_id"], ["id"],
                          ondelete="SET NULL")
    op.create_index("ix_questions_exam_book_id", "questions", ["exam_book_id"])
    op.create_index("ix_questions_exam_program", "questions", ["exam_program"],
                    postgresql_where=sa.text("exam_program IS NOT NULL"))
    op.add_column("question_options", sa.Column("sealed_correct", sa.Text))
    op.add_column("question_options", sa.Column("image_asset_id", UUID(as_uuid=True)))
    op.create_foreign_key("fk_question_options_image_asset_id_media_assets", "question_options", "media_assets",
                          ["image_asset_id"], ["id"], ondelete="SET NULL")


def downgrade() -> None:
    op.drop_column("question_options", "image_asset_id")
    op.drop_column("question_options", "sealed_correct")
    op.drop_index("ix_questions_exam_program", table_name="questions")
    op.drop_column("questions", "prompt_i18n")
    op.drop_column("questions", "exam_order")
    op.drop_column("questions", "exam_book_id")
    op.drop_column("questions", "exam_program")
    op.drop_constraint("uq_documents_exam_book_part", "documents", type_="unique")
    op.drop_constraint("fk_documents_exam_book_id_exam_books", "documents", type_="foreignkey")
    op.drop_column("documents", "page_offset")
    op.drop_column("documents", "part_no")
    op.drop_column("documents", "exam_book_id")
    op.drop_table("exam_books")

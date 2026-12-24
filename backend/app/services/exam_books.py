"""Buku soal (docs/104): PDF besar atau paket ZIP yang isinya disimpan terenkripsi dan menjadi soal simulasi.

PDF: potongan unggahan digabung -> berkas asli dienkripsi -> dipecah per PART_PAGES halaman -> tiap bagian dibaca
berurutan lewat alur import yang sudah ada -> admin meninjau -> soal yang disetujui masuk Question Bank -> admin
menayangkan bukunya -> soalnya dipakai simulasi. Hanya satu bagian dibaca pada satu waktu, jadi antrean AI Worker tetap
terbuka untuk pekerjaan lain, dan proses yang terputus dilanjutkan dari bagian terakhir.

Paket ZIP: soal, gambar, audio, dan kuncinya sudah tersusun (exam_pack.py), langsung menjadi soal berstatus draf.
"""
import hashlib
import logging
import tempfile
import threading
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session, selectinload

from app.core import content_crypto
from app.core.config import get_settings
from app.models import (
    Document, ExamBook, ExtractionJob, LearningMaterial, MediaAsset, MediaFolder, Question,
    QuestionExplanation, User,
)
from app.models.enums import (
    AnswerOrigin, Category, ContentOrigin, DocumentStatus, ExplanationKind, JobStatus, MediaKind, SourceType,
    VerificationStatus,
)
from app.schemas.exam_books import (
    AudioIn, BookAudio, BookCreate, BookOut, BookQuestionOption, BookQuestionOut, BookQuestionsOut, BooksOut, PartOut, ReadIn,
)
from app.services import audit, exam_pack, import_service, jft_exam_service, media_service, ocr_dispatch
from app.services.document_reader import MIME_BY_EXT
from app.services.storage import StorageError, get_storage, media_prefix, put_sealed, put_sealed_file, user_prefix

log = logging.getLogger("manabi.exam_books")
MAX_MB = 1024
MAX_PAGES = 1500
PART_PAGES = 40
CHUNK_MB = 48                        # potongan unggahan browser, supaya tidak tertahan batas ukuran di proxy
STALE = timedelta(minutes=10)        # tanpa kemajuan selama ini: dilanjutkan lagi
LEVEL = 4                            # folder bukunya. JFT-Basic mengukur A2, di MANABI materinya berada di N4
NOT_READY = "Server belum punya kunci enkripsi, jadi buku soal belum bisa disimpan dengan aman."


def _err(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, detail={"code": code, "message": message})


def prefix(user_id: uuid.UUID) -> str:
    return f"exam-book/{user_id}/"


def _spawn(fn, *args) -> None:
    """Pekerjaan latar di proses server ini. Bila server dimatikan di tengah jalan, resume() melanjutkannya."""
    threading.Thread(target=fn, args=args, daemon=True).start()


def own(db: Session, user: User, book_id: uuid.UUID) -> ExamBook:
    b = db.get(ExamBook, book_id)
    if b is None or b.owner_id != user.id:
        raise _err(404, "not_found", "Buku soal tidak ditemukan")
    return b


# ------------------------------------------------------------------ unggah

def _check_keys(user: User, keys: list[str]) -> None:
    if any(not k.startswith(prefix(user.id)) or ".." in k for k in keys):
        raise _err(403, "forbidden", "File bukan milik akun ini")


def save_chunk(user: User, data: bytes) -> str:
    """Development (storage lokal). Di produksi browser mengirim potongan langsung ke object storage."""
    if get_settings().resolved_storage_backend != "local":
        raise _err(400, "use_direct_upload", "Server memakai object storage. Unggah lewat jalur langsung.")
    if len(data) > CHUNK_MB * 1024 * 1024:
        raise _err(413, "file_too_large", "Potongan berkas terlalu besar")
    return get_storage("local").put(user.id, "potongan.bin", data, prefix=prefix(user.id))


def create(db: Session, user: User, body: BookCreate) -> ExamBook:
    if not content_crypto.ready():
        raise _err(503, "encryption_not_ready", NOT_READY)
    if not body.rights_confirmed:
        raise _err(422, "rights_required", "Nyatakan dulu bahwa kamu berhak memakai buku soal ini")
    kind = {"pdf": "pdf", "zip": "pack"}.get(body.filename.rsplit(".", 1)[-1].lower())
    if kind is None:
        raise _err(422, "unsupported_type", "Gunakan berkas PDF, atau paket soal MANABI dalam bentuk ZIP")
    _check_keys(user, body.keys)
    backend = get_settings().resolved_storage_backend
    storage = get_storage(backend)
    try:
        size = sum(storage.head(k)[0] for k in body.keys)
    except StorageError as e:
        raise _err(404, "blob_not_found", "Berkas unggahan tidak ditemukan. Ulangi unggah.") from e
    if size > MAX_MB * 1024 * 1024:
        _drop(storage, body.keys)
        raise _err(413, "file_too_large", f"Ukuran berkas maksimal {MAX_MB} MB")
    b = ExamBook(owner_id=user.id, title=body.title.strip(), kind=kind, original_filename=body.filename[:255], size_bytes=size,
                 storage_backend=backend, upload_keys=body.keys, rights_confirmed_at=datetime.now(UTC))
    db.add(b)
    db.flush()
    audit.record(db, "exam_book.created", user.id, "exam_book", str(b.id), meta={"size": size, "kind": kind})
    return b


def _drop(storage, keys: list[str]) -> None:
    for k in keys:
        try:
            storage.delete(k)
        except StorageError:
            log.warning("potongan unggahan buku soal belum terhapus: %s", k)


def _assemble(storage, keys: list[str], dst: Path) -> str:
    """Gabungkan potongan unggahan ke satu berkas sementara. Mengembalikan sha256-nya."""
    digest = hashlib.sha256()
    part = dst.with_suffix(".part")
    with open(dst, "wb") as out:
        for k in keys:
            storage.download_to(k, part)
            with open(part, "rb") as f:
                while block := f.read(1024 * 1024):
                    digest.update(block)
                    out.write(block)
    part.unlink(missing_ok=True)
    return digest.hexdigest()


# ------------------------------------------------------------------ persiapan: enkripsi dan pemecahan

class _Bad(Exception):
    """Berkas tidak bisa dipakai. Pesannya ditampilkan ke admin."""


def prepare(book_id: uuid.UUID) -> None:
    from app.db.session import SessionLocal
    with SessionLocal() as db:
        b = db.get(ExamBook, book_id)
        if b is None or b.status != "preparing":
            return
        try:
            with tempfile.TemporaryDirectory(prefix="buku-") as tmp:
                _prepare(db, b, Path(tmp))
        except (_Bad, exam_pack.PackError) as e:
            db.rollback()
            _fail(db, book_id, str(e))
        except Exception:  # noqa: BLE001 - tugas latar tidak boleh menjatuhkan proses server
            log.exception("buku soal %s gagal disiapkan", book_id)
            db.rollback()
            _fail(db, book_id, "Buku soal gagal disiapkan. Hapus lalu unggah lagi.")


def _fail(db: Session, book_id: uuid.UUID, message: str) -> None:
    b = db.get(ExamBook, book_id)
    if b is not None:
        _drop(get_storage(b.storage_backend), b.upload_keys)
        b.upload_keys, b.status, b.error_message = [], "failed", message[:500]
        db.commit()


def _prepare(db: Session, b: ExamBook, tmp: Path) -> None:
    storage, src = get_storage(b.storage_backend), tmp / "asli.bin"
    if b.storage_key is None:
        digest = _assemble(storage, b.upload_keys, src)
        same = db.scalar(select(ExamBook.title).where(ExamBook.owner_id == b.owner_id, ExamBook.sha256 == digest))
        if same:
            raise _Bad(f"Berkas yang sama sudah ada di buku soal \"{same}\"")
        key = put_sealed_file(storage, prefix(b.owner_id), b.original_filename, src)
        keys, b.sha256, b.storage_key, b.upload_keys = b.upload_keys, digest, key, []
        db.commit()
        _drop(storage, keys)  # berkas terbuka tidak disimpan lagi setelah versi terenkripsinya ada
    else:
        storage.download_to(b.storage_key, src)
    if b.folder_id is None:
        b.folder_id = _folder(db, b)
        db.commit()
    (_load_pack if b.kind == "pack" else _split)(db, b, src)
    b.status, b.error_message = "ready", None
    db.commit()


def _folder(db: Session, b: ExamBook) -> uuid.UUID:
    base, name, n = f"JFT {b.title}"[:110], f"JFT {b.title}"[:110], 1
    while db.scalar(select(MediaFolder.id).where(MediaFolder.owner_id == b.owner_id, MediaFolder.parent_id.is_(None),
                                                 func.lower(MediaFolder.name) == name.lower())):
        n += 1
        name = f"{base} ({n})"
    f = MediaFolder(owner_id=b.owner_id, name=name, jlpt_level=LEVEL)
    db.add(f)
    db.flush()
    return f.id


def _document(db: Session, b: ExamBook, name: str, data: bytes, mime: str, part: int, offset: int, pages: int | None) -> Document:
    storage = get_storage(b.storage_backend)
    key = put_sealed(storage, user_prefix(b.owner_id), name, data)
    # sha256 dibedakan per buku: bagian yang isinya kebetulan sama tetap tercatat sendiri
    digest = hashlib.sha256(f"{b.id}:{part}:".encode() + data).hexdigest()
    d = Document(owner_id=b.owner_id, original_filename=name[:255], mime_type=mime, size_bytes=len(data), sha256=digest,
                 storage_key=key, storage_backend=b.storage_backend, page_count=pages, folder_id=b.folder_id,
                 status=DocumentStatus.UPLOADED, rights_confirmed=True, exam_book_id=b.id, part_no=part, page_offset=offset)
    db.add(d)
    db.flush()
    from app.services.learning_material_service import register_document
    register_document(db, d)
    return d


def _split(db: Session, b: ExamBook, src: Path) -> None:
    import fitz
    try:
        pdf = fitz.open(src, filetype="pdf")
    except Exception as e:  # noqa: BLE001 - PyMuPDF melempar beberapa jenis error untuk PDF rusak
        raise _Bad("PDF rusak atau tidak bisa dibuka") from e
    with pdf:
        if pdf.needs_pass:
            raise _Bad("PDF ini dikunci kata sandi. Buka kuncinya dulu, lalu unggah lagi.")
        if not 1 <= pdf.page_count <= MAX_PAGES:
            raise _Bad(f"PDF harus berisi 1 sampai {MAX_PAGES} halaman, berkas ini {pdf.page_count} halaman")
        b.page_count = pdf.page_count
        db.commit()
        have = set(db.scalars(select(Document.part_no).where(Document.exam_book_id == b.id)))
        stem = b.title[:120]
        for part, first in enumerate(range(0, pdf.page_count, PART_PAGES), 1):
            if part in have:
                continue
            last = min(first + PART_PAGES, pdf.page_count)
            with fitz.open() as out:
                out.insert_pdf(pdf, from_page=first, to_page=last - 1)
                data = out.tobytes(garbage=3, deflate=True)
            _document(db, b, f"{stem} hal {first + 1}-{last}.pdf", data, MIME_BY_EXT["pdf"], part, first, last - first)
            b.updated_at = datetime.now(UTC)  # tanda masih berjalan
            db.commit()


def _load_pack(db: Session, b: ExamBook, src: Path) -> None:
    from app.services import question_bank_service, question_service
    from app.schemas.questions import QuestionIn
    pack, files = exam_pack.read(src)
    owner = db.get(User, b.owner_id)
    storage = get_storage(b.storage_backend)
    doc = _document(db, b, b.original_filename, src.read_bytes(), "application/zip", 1, 0, None)
    doc.status = DocumentStatus.PROCESSED
    b.credits = pack.credits
    assets: dict[str, uuid.UUID] = {}
    for path, data in files.items():
        ext = path.rsplit(".", 1)[-1].lower()
        kind, mime = (MediaKind.IMAGE, exam_pack.IMAGES[ext]) if ext in exam_pack.IMAGES else (MediaKind.AUDIO, exam_pack.AUDIO[ext])
        if not media_service.sniff_ok(data, mime):
            raise exam_pack.PackError(f"Isi berkas tidak cocok dengan jenisnya: {path}")
        name = path.rsplit("/", 1)[-1]
        a = MediaAsset(owner_id=b.owner_id, folder_id=b.folder_id, kind=kind, title=f"{b.title} {name}"[:160], filename=name[:255],
                       mime_type=mime, size_bytes=len(data), storage_backend=b.storage_backend,
                       storage_key=put_sealed(storage, media_prefix(b.owner_id), name, data))
        db.add(a)
        db.flush()
        assets[path] = a.id
    first = None
    for p in pack.questions:
        stem, target = p.stem
        # Kunci dari penyusun paket baru dianggap pasti setelah admin menayangkan paketnya (publish)
        q = question_service.create_question(
            db, owner, QuestionIn(
                category=p.db_category, question_type=p.question_type, prompt_ja=p.instruction["en"][:1000], stem_ja=stem, target_text=target,
                passage_ja=p.script_ja if p.section == "listening" else p.passage_ja,
                options=[{"text_ja": o.text} for o in p.options], correct_position=p.answer, difficulty=2,
                verification_status=VerificationStatus.NEEDS_REVIEW, change_note=f"Paket {b.title} nomor {p.number}"[:255]),
            source_type=SourceType.DOCUMENT, source_document_id=doc.id, answer_origin=AnswerOrigin.AI_SUGGESTED,
            exam_program=b.program)
        q.exam_book_id, q.exam_order, q.folder_id = b.id, p.number, b.folder_id
        q.source_question_number, q.prompt_i18n = str(p.number), p.instruction
        q.image_asset_id, q.audio_asset_id = assets.get(p.image), assets.get(p.audio)
        for o, given in zip(sorted(q.options, key=lambda o: o.position), p.options, strict=True):
            o.image_asset_id = assets.get(given.image)
        for kind, text in ((ExplanationKind.CORRECT_ANSWER, p.explanation_id), (ExplanationKind.TRANSLATION_ID, p.translation_id),
                           (ExplanationKind.IMAGE_DESCRIPTION, p.image_description_id)):
            if text:
                db.add(QuestionExplanation(question_id=q.id, kind=kind, language="id", content={"text": text}, created_by=owner.id,
                                           origin=ContentOrigin.AI_GENERATED, verification_status=VerificationStatus.NEEDS_REVIEW))
        first = first or q
    db.flush()
    question_bank_service.attach_question(db, owner.id, first, "exam_pack")


# ------------------------------------------------------------------ membaca bagian demi bagian

def read(db: Session, user: User, book_id: uuid.UUID, body: ReadIn) -> ExamBook:
    b = own(db, user, book_id)
    if b.kind != "pdf" or b.status != "ready":
        raise _err(409, "not_ready", "Buku soal ini belum siap dibaca")
    if body.until and body.use_ai:
        if get_settings().resolved_ai_provider == "none":
            raise _err(422, "ai_not_configured", import_service.AI_NOT_CONFIGURED_MSG)
        if not body.ai_consent:
            raise _err(422, "ai_consent_required", "Setujui pengiriman isi halaman ke layanan AI, atau pilih mode tanpa AI")
    b.read_until = body.until
    if body.until:
        b.use_ai = body.use_ai
    db.commit()
    advance(db, b.id)
    db.refresh(b)
    return b


def _latest_jobs(db: Session, book_id: uuid.UUID):
    """(document_id, part_no, offset, halaman, status dokumen, id job, status job, progres, error, diperbarui)."""
    j = (select(ExtractionJob.id, ExtractionJob.document_id, ExtractionJob.status, ExtractionJob.progress_pct,
                ExtractionJob.error_message, ExtractionJob.updated_at)
         .ext(distinct_on(ExtractionJob.document_id)).order_by(ExtractionJob.document_id, ExtractionJob.created_at.desc()).subquery())
    return db.execute(select(
        Document.id.label("doc"), Document.part_no, Document.page_offset, Document.page_count, Document.status.label("doc_status"),
        j.c.id.label("job"), j.c.status.label("state"), j.c.progress_pct, j.c.error_message, j.c.updated_at)
        .outerjoin(j, j.c.document_id == Document.id)
        .where(Document.exam_book_id == book_id, Document.deleted_at.is_(None)).order_by(Document.part_no)).all()


def _waiting(p) -> bool:
    return p.job is None and p.doc_status != DocumentStatus.FAILED


def advance(db: Session, book_id: uuid.UUID) -> None:
    """Mulai bagian berikutnya bila tidak ada bagian lain yang sedang dibaca. Aman dipanggil berkali-kali."""
    b = db.scalar(select(ExamBook).where(ExamBook.id == book_id).with_for_update())
    if b is None or b.kind != "pdf" or b.status != "ready":
        db.commit()
        return
    owner, prev = db.get(User, b.owner_id), None
    for p in _latest_jobs(db, b.id):
        if p.state in import_service.ACTIVE:
            break
        if not _waiting(p):
            prev = p
            continue
        if p.part_no > b.read_until:
            break
        state = None
        if prev is not None and prev.job is not None and prev.part_no == p.part_no - 1 and not b.use_ai:
            pages = db.scalar(select(ExtractionJob.pages).where(ExtractionJob.id == prev.job)) or [{}]
            state = pages[-1].get("rule_state_out")
        try:
            job = import_service.start_job(db, owner, p.doc, use_ai=b.use_ai, ai_consent=b.use_ai,
                                           extraction_mode="ai" if b.use_ai else "local", rule_state=state)
        except HTTPException as e:
            log.warning("bagian %s buku soal %s tidak bisa dibaca: %s", p.part_no, b.id, e.detail)
            db.get(Document, p.doc).status = DocumentStatus.FAILED
            db.flush()
            prev = None
            continue
        db.commit()
        if ocr_dispatch.needs_worker(job):
            ocr_dispatch.dispatch(db, job)
        _spawn(import_service.run_in_background, job.id, owner.id)
        return
    db.commit()


def resume(db: Session, b: ExamBook) -> None:
    """Dipanggil saat admin membuka halaman buku soal: lanjutkan pekerjaan yang terputus (mis. server dimulai ulang)."""
    now = datetime.now(UTC)
    if b.status == "preparing":
        if now - b.updated_at > STALE:
            b.updated_at = now
            db.commit()
            _spawn(prepare, b.id)
        return
    if b.kind != "pdf" or b.status != "ready":
        return
    parts = _latest_jobs(db, b.id)
    active = next((p for p in parts if p.state in import_service.ACTIVE), None)
    if active is None:
        if any(_waiting(p) and p.part_no <= b.read_until for p in parts):
            advance(db, b.id)
        return
    job = db.get(ExtractionJob, active.job)
    ocr_dispatch.ensure(db, job)
    if now - active.updated_at > STALE and import_service.has_runnable(job):
        _spawn(import_service.run_in_background, job.id, b.owner_id)


# ------------------------------------------------------------------ audio, tayang, hapus

def add_audio(db: Session, user: User, book_id: uuid.UUID, body: AudioIn) -> MediaAsset:
    b = own(db, user, book_id)
    _check_keys(user, body.keys)
    kind, mime = media_service.classify(body.filename)
    storage = get_storage(b.storage_backend)
    try:
        with tempfile.TemporaryDirectory(prefix="audio-") as tmp:
            src = Path(tmp) / "audio.bin"
            _assemble(storage, body.keys, src)
            size = src.stat().st_size
            with open(src, "rb") as f:
                ok = kind == MediaKind.AUDIO and media_service.sniff_ok(f.read(64), mime)
            if not ok or size > media_service.MEDIA_MAX_MB * 1024 * 1024:
                raise _err(422, "media_rejected", f"Gunakan audio MP3, M4A, WAV, atau OGG, paling besar {media_service.MEDIA_MAX_MB} MB")
            key = put_sealed_file(storage, media_prefix(user.id), body.filename, src)
    except StorageError as e:
        raise _err(404, "blob_not_found", "Berkas unggahan tidak ditemukan. Ulangi unggah.") from e
    finally:
        _drop(storage, body.keys)
    a = MediaAsset(owner_id=user.id, folder_id=b.folder_id, kind=kind, title=body.filename.rsplit(".", 1)[0][:160],
                   filename=body.filename[:255], mime_type=mime, size_bytes=size, storage_backend=b.storage_backend, storage_key=key)
    db.add(a)
    db.flush()
    return a


def _questions(book_id: uuid.UUID):
    return select(Question).where(Question.exam_book_id == book_id, Question.deleted_at.is_(None))


def publish(db: Session, user: User, book_id: uuid.UUID, on: bool) -> ExamBook:
    b = own(db, user, book_id)
    if not on:
        b.published_at = None
    elif b.published_at is None:
        if b.kind == "pack":
            for q in db.scalars(_questions(b.id).where(Question.verification_status != VerificationStatus.REJECTED,
                                                       Question.answer_origin == AnswerOrigin.AI_SUGGESTED)):
                q.answer_origin, q.verification_status = AnswerOrigin.USER_VERIFIED, VerificationStatus.VERIFIED
            db.flush()
        if sum(_by_section(db, b).values()) < jft_exam_service.MINIMUM:
            raise _err(422, "not_enough_questions", f"Setujui paling sedikit {jft_exam_service.MINIMUM} soal yang kuncinya sudah pasti dulu")
        b.published_at = datetime.now(UTC)
    audit.record(db, "exam_book.published" if on else "exam_book.unpublished", user.id, "exam_book", str(b.id))
    return b


def delete(db: Session, user: User, book_id: uuid.UUID) -> None:
    b = own(db, user, book_id)
    if b.published_at is not None:
        raise _err(409, "book_published", "Hentikan penayangan buku ini dulu sebelum menghapusnya")
    if b.status == "preparing" and datetime.now(UTC) - b.updated_at < STALE:
        raise _err(409, "book_busy", "Buku ini masih disiapkan. Tunggu sampai selesai.")
    b.read_until = 0
    for d in db.scalars(select(Document).where(Document.exam_book_id == b.id, Document.deleted_at.is_(None))):
        import_service.delete_document(db, user, d.id)
    now = datetime.now(UTC)
    for q in db.scalars(_questions(b.id)):
        q.deleted_at = now  # hasil simulasi siswa yang lama tetap bisa dibuka
    db.flush()
    _drop(get_storage(b.storage_backend), [*b.upload_keys, *([b.storage_key] if b.storage_key else [])])
    audit.record(db, "exam_book.deleted", user.id, "exam_book", str(b.id))
    db.delete(b)


# ------------------------------------------------------------------ tampilan

def _by_section(db: Session, b: ExamBook) -> dict[str, int]:
    """Soal yang tampil bila buku ini ditayangkan. Kunci paket draf baru disetujui saat admin menayangkannya."""
    out = dict.fromkeys((key for key, _, _ in jft_exam_service.SECTIONS), 0)
    for cat, n in db.execute(select(Question.category, func.count()).where(
            Question.exam_book_id == b.id, *jft_exam_service.usable(published=False, sure=not _draft_pack(b))).group_by(Question.category)):
        out[jft_exam_service.SECTION_OF[cat]] += n
    return out


def _part(p, counts: dict[str, int], material: uuid.UUID | None) -> PartOut:
    if p.job is None:
        status = "failed" if p.doc_status == DocumentStatus.FAILED else "waiting"
    elif p.state in import_service.ACTIVE:
        status = "reading"
    else:
        status = {JobStatus.AWAITING_REVIEW: "review", JobStatus.COMPLETED: "done"}.get(p.state, "failed")
    return PartOut(document_id=p.doc, material_id=material, part_no=p.part_no, page_from=p.page_offset + 1,
                   page_to=p.page_offset + (p.page_count or 0), status=status, progress_pct=p.progress_pct or 0,
                   candidates=sum(counts.values()), approved=counts.get("approved", 0), pending=counts.get("pending", 0),
                   error_message=p.error_message)


def _draft_pack(b: ExamBook) -> bool:
    return b.kind == "pack" and b.published_at is None


def out(db: Session, b: ExamBook) -> BookOut:
    rows = _latest_jobs(db, b.id) if b.kind == "pdf" else []
    counts = import_service._counts(db, [p.job for p in rows if p.job])
    materials = dict(db.execute(select(LearningMaterial.document_id, LearningMaterial.id).where(
        LearningMaterial.document_id.in_([p.doc for p in rows]))).all()) if rows else {}
    audio = db.scalars(select(MediaAsset).where(MediaAsset.folder_id == b.folder_id, MediaAsset.kind == MediaKind.AUDIO)
                       .order_by(MediaAsset.title)) if b.folder_id and b.kind == "pdf" else []
    qs = _questions(b.id).subquery()
    sure = (AnswerOrigin.SOURCE_DOCUMENT, AnswerOrigin.USER_VERIFIED)
    needs_key = db.scalar(select(func.count()).select_from(qs).where(qs.c.answer_origin.not_in(sure))) or 0 if not _draft_pack(b) else 0
    needs_audio = db.scalar(select(func.count()).select_from(qs).where(qs.c.category == Category.LISTENING,
                                                                       qs.c.audio_asset_id.is_(None))) or 0
    return BookOut(
        id=b.id, title=b.title, kind=b.kind, original_filename=b.original_filename, size_bytes=b.size_bytes, page_count=b.page_count,
        status=b.status, error_message=b.error_message, use_ai=b.use_ai, read_until=b.read_until, published_at=b.published_at,
        created_at=b.created_at, parts=[_part(p, counts.get(p.job, {}), materials.get(p.doc)) for p in rows],
        audio=[BookAudio(id=a.id, title=a.title, duration_seconds=a.duration_seconds) for a in audio],
        by_section=_by_section(db, b), needs_key=needs_key, needs_audio=needs_audio)


def listing(db: Session, user: User) -> BooksOut:
    books = list(db.scalars(select(ExamBook).where(ExamBook.owner_id == user.id).order_by(ExamBook.created_at.desc())))
    for b in books:
        resume(db, b)
    return BooksOut(ready=content_crypto.ready(), max_mb=MAX_MB, max_pages=MAX_PAGES, chunk_mb=CHUNK_MB,
                    ai_available=get_settings().resolved_ai_provider != "none", items=[out(db, b) for b in books])


def questions(db: Session, user: User, book_id: uuid.UUID, offset: int, limit: int) -> BookQuestionsOut:
    b = own(db, user, book_id)
    total = db.scalar(select(func.count()).select_from(_questions(b.id).subquery())) or 0
    rows = list(db.scalars(_questions(b.id).options(selectinload(Question.options)).order_by(
        Question.exam_order.nulls_last(), Question.source_page, Question.created_at, Question.id).offset(offset).limit(limit)))
    notes = dict(db.execute(select(QuestionExplanation.question_id, QuestionExplanation.content["text"].astext).where(
        QuestionExplanation.question_id.in_([q.id for q in rows]), QuestionExplanation.language == "id",
        QuestionExplanation.kind == ExplanationKind.CORRECT_ANSWER)).all())
    return BookQuestionsOut(total=total, items=[BookQuestionOut(
        id=q.id, number=q.source_question_number, section=jft_exam_service.SECTION_OF[q.category], question_type=q.question_type,
        prompt_ja=q.prompt_ja, prompt_i18n=q.prompt_i18n, passage_ja=q.effective_passage_ja, stem_ja=q.stem_ja,
        audio_asset_id=q.audio_asset_id, image_asset_id=q.image_asset_id, source_page=q.source_page, explanation=notes.get(q.id),
        options=[BookQuestionOption(position=o.position, text_ja=o.text_ja, image_asset_id=o.image_asset_id, is_correct=o.is_correct)
                 for o in q.options]) for q in rows])

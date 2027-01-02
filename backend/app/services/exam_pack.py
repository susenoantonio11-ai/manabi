"""Paket simulasi ujian yang ditulis di luar situs (docs/193): satu ZIP berisi satu atau beberapa paket soal lengkap.

Satu pintu untuk paket JFT dan JLPT N5 sampai N1 (docs/198).
Satu paket menjadi satu koleksi Question Bank yang langsung terbit, jadi terdaftar di daftar paket Simulasi
(`exam_setup._packages`). Isi soal tidak ada di repo: semuanya dari ZIP yang diunggah akun official.
Paket dengan nama yang sudah ada tidak ditimpa, kecuali akun official memilih "Ganti isi paket" (docs/198): soal yang sama
diperbarui di tempatnya, jadi nomor soal dan riwayat siswa tetap.
"""
import hashlib
import json
import re
import tempfile
import uuid
import zipfile
from pathlib import Path

from fastapi import HTTPException
from pydantic import BaseModel, Field, ValidationError, model_validator
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.models import ExamPackPart, MediaAsset, MediaFolder, User
from app.models.enums import AnswerOrigin, Category, MediaKind, SourceType, VerificationStatus
from app.models.question_bank import QuestionBankFolder, QuestionBankRecord, QuestionBankRecordQuestion, QuestionBankTransfer
from app.schemas.question_bank import QBFolderIn, TransferIn
from app.schemas.questions import QuestionIn
from app.services import audio_script, audit, curriculum_book, furigana, question_bank_service as qb, question_kind, question_service
from app.services.storage import StorageError, get_storage

FORMAT = "manabi-exam-pack/1"
MAX_MB = curriculum_book.MAX_MB
MAX_OPEN_MB = 600
MAX_PACKS = 60
EXAMS = ("jft", "jlpt")                # satu pintu untuk semua paket simulasi (user 2026-12-29, docs/198)
_JFT = re.compile(r"(?<![a-z])jft(?![a-z])", re.IGNORECASE)    # sama dengan exam_program.JFT: nama yang memuat JFT menjadi soal JFT


def folders(exam: str, level: int) -> tuple[str, str]:
    """Rak Question Bank paketnya. Rak JLPT tidak boleh memuat kata JFT, karena itu pemisah soal kedua ujian."""
    return ("Persiapan & Simulasi Ujian JFT", "Simulasi") if exam == "jft" else ("Persiapan & Simulasi Ujian JLPT", f"Simulasi N{level}")


def audio_folders(exam: str, level: int) -> tuple[str, ...]:
    """Folder Media Library untuk audio paket: JFT satu folder (user 2026-12-28), JLPT satu rak dengan folder per level (docs/200)."""
    return ("JFT-choukai-Simulasi",) if exam == "jft" else ("JLPT-choukai-Simulasi", f"JLPT-N{level}-choukai-Simulasi")


from app.services.learning_catalog_service import PACK_KEY as KEY  # collection_key koleksinya
FILE = "manabi-paket-"                  # berkas paket tidak didaftarkan sebagai materi Content Studio
_NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9._ -]{2,79}")
_FILE = re.compile(r"(img|audio)/[A-Za-z0-9._-]{1,80}\.(webp|png|jpg|mp3)")
_MIME = {"webp": "image/webp", "png": "image/png", "jpg": "image/jpeg", "mp3": "audio/mpeg"}


class PackQuestion(BaseModel):
    category: Category
    kind: str = Field(min_length=1, max_length=48)
    prompt: str = Field(min_length=1, max_length=1000)          # petunjuk soal dalam bahasa siswa
    stem: str = Field(min_length=1, max_length=4000)
    passage: str = Field(default="", max_length=20000)
    target: str = Field(default="", max_length=64)
    options: list[str] = Field(min_length=3, max_length=4)
    answer: int = Field(ge=1, le=4)
    why: str = Field(min_length=1, max_length=8000)
    translation: str = Field(default="", max_length=8000)
    tip: str = Field(default="", max_length=600)                # コツ: satu trik mengerjakan, tanpa menyebut jawabannya (docs/208)
    image: str = ""
    clip: tuple[int, int] | None = None                         # (mulai, selesai) dalam milidetik di audio paket

    @model_validator(mode="after")
    def _whole(self):
        if self.answer > len(self.options) or len(set(self.options)) != len(self.options) or any(not o.strip() for o in self.options):
            raise ValueError("pilihan atau kunci tidak sah")
        if (self.category == Category.LISTENING) != bool(self.clip):
            raise ValueError("soal mendengar wajib punya potongan audio, soal lain tidak")
        if self.clip and not 0 <= self.clip[0] < self.clip[1]:
            raise ValueError("potongan audio tidak sah")
        if self.image and not _FILE.fullmatch(self.image):
            raise ValueError("nama berkas tidak sah")
        return self


class Pack(BaseModel):
    name: str
    exam: str
    level: int = Field(default=4, ge=1, le=5)   # JLPT: level paketnya (N5 sampai N1). JFT: hanya letak rak, tidak ada kesetaraan resmi
    audio: str = ""                     # satu mp3 untuk semua soal mendengar paket ini
    audio_title: str = Field(default="", max_length=120)
    seconds: float | None = Field(default=None, gt=0, le=7200)
    questions: list[PackQuestion] = Field(min_length=10, max_length=120)

    @model_validator(mode="after")
    def _known(self):
        if not _NAME.fullmatch(self.name) or self.exam not in EXAMS:
            raise ValueError("nama paket atau ujian tidak sah")
        jlpt = self.exam == "jlpt"
        # Nama menentukan ujiannya di seluruh situs: paket JLPT bernama JLPT.N4.… dan tidak memuat JFT, paket JFT memuat JFT
        if jlpt != self.name.upper().startswith(f"JLPT.N{self.level}.") or jlpt == bool(_JFT.search(self.name)) or (jlpt and _JFT.search(self.audio_title)):
            raise ValueError("nama paket tidak cocok dengan ujian atau levelnya")
        heard = [q.clip for q in self.questions if q.clip]
        if bool(heard) != bool(self.audio) or (self.audio and not (_FILE.fullmatch(self.audio) and self.seconds)):
            raise ValueError("audio paket tidak sah")
        if any(c[1] > self.seconds * 1000 + 500 for c in heard):
            raise ValueError("potongan audio melewati panjang audionya")
        for q in self.questions:
            if q.kind not in (question_kind.JLPT if jlpt else question_kind.JFT)[q.category.value]:
                raise ValueError(f"jenis soal {q.kind} tidak ada di bagian {q.category.value}")
        return self


class PackFile(BaseModel):
    format: str
    packs: list[Pack] = Field(min_length=1, max_length=MAX_PACKS)


class PackOut(BaseModel):
    name: str
    questions: int
    added: bool         # False = nama ini sudah ada, tidak ditimpa
    record_id: uuid.UUID
    replaced: bool = False  # True = isi paket yang sudah ada diganti
    exam: str = "jft"       # rak di daftar paket (docs/200): jft atau jlpt
    level: int | None = None    # JLPT: 5 sampai 1. JFT tidak punya level
    published: bool = True      # False = masih ditinjau: hanya akun official yang melihatnya (docs/207)
    parts: list[Category] = []  # kelas yang sudah terbit ke Persiapan selama paketnya masih ditinjau (docs/251)


class PackItem(BaseModel):
    """Satu soal paket untuk ditinjau akun official, lengkap dengan kunci dan pembahasannya."""
    id: uuid.UUID
    no: int
    category: Category
    kind: str
    prompt: str
    stem: str
    target: str
    passage: str
    options: list[str]
    answer: int
    explanation: str
    translation: str
    tip: str = ""
    audio_asset_id: uuid.UUID | None
    audio_start_ms: int | None
    audio_end_ms: int | None
    image_asset_id: uuid.UUID | None


class PackView(PackOut):
    items: list[PackItem]


def _err(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, {"code": code, "message": message})


def _folder(db: Session, admin: User, exam: str, level: int) -> uuid.UUID:
    parent = None
    for name in folders(exam, level):
        f = db.scalar(select(QuestionBankFolder).where(func.lower(QuestionBankFolder.name) == name.lower(),
                                                       QuestionBankFolder.parent_id.is_(None) if parent is None else QuestionBankFolder.parent_id == parent))
        parent = (f or qb.create_folder(db, admin, QBFolderIn(name=name, parent_id=parent))).id
    return parent


def _media_folder(db: Session, admin: User, exam: str, level: int) -> uuid.UUID:
    parent = None
    for name in audio_folders(exam, level):
        f = db.scalar(select(MediaFolder).where(MediaFolder.owner_id == admin.id, func.lower(MediaFolder.name) == name.lower(),
                                                MediaFolder.parent_id.is_(None) if parent is None else MediaFolder.parent_id == parent))
        if f is None:
            f = MediaFolder(owner_id=admin.id, name=name, parent_id=parent)
            db.add(f)
            db.flush()
        parent = f.id
    return parent


def _asset(db: Session, admin: User, pack: str, name: str, data: bytes, seconds: float | None, title: str = "", folder: uuid.UUID | None = None) -> MediaAsset:
    ext = name.rsplit(".", 1)[1]
    audio = ext == "mp3"
    filename = f"{FILE}{hashlib.sha256(data).hexdigest()[:12]}.{ext}"
    backend = get_settings().resolved_storage_backend
    key = get_storage(backend).put(admin.id, filename, data)
    if title:
        filename = f"{title}.{ext}"
    a = MediaAsset(owner_id=admin.id, folder_id=folder, kind=MediaKind.AUDIO if audio else MediaKind.IMAGE, title=(title or f"{pack} · {name}")[:160], filename=filename,
                   mime_type=_MIME[ext], size_bytes=len(data), storage_backend=backend, storage_key=key, duration_seconds=seconds if audio else None,
                   note="Suara dibuat mesin" if audio else None)
    db.add(a)
    db.flush()
    return a


def _read(path: Path) -> tuple[PackFile, zipfile.ZipFile]:
    try:
        z = zipfile.ZipFile(path)
    except zipfile.BadZipFile as e:
        raise _err(422, "bad_pack", "Berkas ini bukan ZIP yang bisa dibuka.") from e
    if sum(i.file_size for i in z.infolist()) > MAX_OPEN_MB * 1024 * 1024:
        raise _err(413, "file_too_large", "Isi paket terlalu besar.")
    try:
        f = PackFile.model_validate(json.loads(z.read("pack.json")))
    except KeyError as e:
        raise _err(422, "bad_pack", "pack.json tidak ada di dalam ZIP.") from e
    except (ValueError, ValidationError) as e:
        where = ".".join(str(x) for x in e.errors()[0]["loc"]) if isinstance(e, ValidationError) else "pack.json"
        raise _err(422, "bad_pack", f"Isi paket tidak sah di {where}.") from e
    if f.format != FORMAT:
        raise _err(422, "bad_pack", f"Format paket harus {FORMAT}.")
    names = set(z.namelist())
    if len({p.name.lower() for p in f.packs}) != len(f.packs):
        raise _err(422, "bad_pack", "Ada dua paket dengan nama yang sama.")
    for p in f.packs:
        for n, q in enumerate(p.questions, 1):
            for x in (q.image, p.audio if n == 1 else ""):
                if x and f"{p.name}/{x}" not in names:
                    raise _err(422, "bad_pack", f"Berkas {x} untuk {p.name} soal {n} tidak ada di ZIP.")
    return f, z


def _input(p: Pack, x: PackQuestion, sound: uuid.UUID | None, image: uuid.UUID | None, note: str) -> QuestionIn:
    return QuestionIn(
        category=x.category, question_type=x.kind, prompt_ja=x.prompt, stem_ja=x.stem, target_text=x.target or None, passage_ja=x.passage or None,
        options=[{"text_ja": o} for o in x.options], correct_position=x.answer, translation_id=x.translation or None, explanation=x.why,
        verification_status=VerificationStatus.VERIFIED, audio_asset_id=sound if x.clip else None, image_asset_id=image, change_note=note)


def _finish(db: Session, admin: User, q, n: int, x: PackQuestion) -> None:
    from app.models.enums import ContentOrigin, ExplanationKind
    from app.services.ai_service import _upsert
    q.question_order, q.source_question_number = n, str(n)
    q.audio_start_ms, q.audio_end_ms = x.clip if x.clip else (None, None)
    _upsert(db, admin, q, ExplanationKind.FURIGANA, furigana.for_question(q.prompt_ja, q.stem_ja, q.passage_ja, x.options), ContentOrigin.ANALYZER, language="ja")
    if x.tip.strip():       # ZIP tanpa コツ tidak menghapus コツ yang sudah ada
        _upsert(db, admin, q, ExplanationKind.EXAM_STRATEGY, {"text": "", "key_points": [x.tip.strip()]}, ContentOrigin.USER,
                protect_human=False, status=VerificationStatus.VERIFIED)


def _replace(db: Session, admin: User, z: zipfile.ZipFile, p: Pack, record: QuestionBankRecord) -> PackOut:
    """Isi paket yang sudah ada diganti di tempatnya: baris soalnya tetap, jadi riwayat siswa dan tautan lama tidak putus."""
    from app.models import Question
    if not (record.collection_key or "").startswith(KEY):
        raise _err(409, "not_a_pack", f"{p.name} sudah ada, tetapi bukan paket simulasi dari ZIP.")
    if p.exam == "jlpt" and record.jlpt_level != p.level:
        raise _err(409, "pack_level_changed", f"{p.name} sudah terdaftar di level lain.")
    old = db.scalars(select(Question).join(QuestionBankRecordQuestion, QuestionBankRecordQuestion.question_id == Question.id)
                     .where(QuestionBankRecordQuestion.record_id == record.id).order_by(Question.question_order)).all()
    if len(old) != len(p.questions):
        raise _err(409, "pack_size_changed", f"{p.name} berisi {len(old)} soal, ZIP ini {len(p.questions)} soal. Isi hanya bisa diganti bila jumlah soalnya sama.")
    kept: dict[tuple[str, int], uuid.UUID] = {}
    for q in old:
        for i in (q.image_asset_id, q.audio_asset_id):
            a = db.get(MediaAsset, i) if i else None
            if a is not None:
                kept[(a.filename, a.size_bytes)] = a.id

    def asset(name: str, title: str = "", seconds: float | None = None, folder: uuid.UUID | None = None) -> uuid.UUID | None:
        if not name:
            return None
        data = z.read(f"{p.name}/{name}")
        ext = name.rsplit(".", 1)[1]
        filename = f"{title}.{ext}" if title else f"{FILE}{hashlib.sha256(data).hexdigest()[:12]}.{ext}"
        if (filename, len(data)) not in kept:           # berkas yang sama tidak disimpan dua kali
            kept[(filename, len(data))] = _asset(db, admin, p.name, name, data, seconds, title, folder).id
        return kept[(filename, len(data))]

    sound = asset(p.audio, p.audio_title, p.seconds, _media_folder(db, admin, p.exam, p.level)) if p.audio else None
    for n, (q, x) in enumerate(zip(old, p.questions), 1):
        q = question_service.update_question(db, admin, q.id, _input(p, x, sound, asset(x.image), f"Isi paket {p.name} diganti"))
        _finish(db, admin, q, n, x)
    db.flush()
    audit.record(db, "exam_pack.replaced", admin.id, "question_bank_record", str(record.id), meta={"name": p.name, "questions": len(old)})
    return PackOut(name=p.name, questions=len(old), added=False, record_id=record.id, replaced=True)


def _add(db: Session, admin: User, z: zipfile.ZipFile, p: Pack, replace: bool = False) -> PackOut:
    old = db.scalar(select(QuestionBankRecord).where(func.lower(QuestionBankRecord.title) == p.name.lower()))
    if old is not None:
        if replace:
            return _replace(db, admin, z, p, old)
        n = db.scalar(select(func.count()).select_from(QuestionBankRecordQuestion).where(QuestionBankRecordQuestion.record_id == old.id))
        return PackOut(name=p.name, questions=n or 0, added=False, record_id=old.id)
    record, _ = qb.ensure_collection(db, admin.id, f"{KEY}{p.name.lower()}", p.name, admin.id, "exam_pack")
    record.jlpt_level, record.folder_id = p.level, _folder(db, admin, p.exam, p.level)
    files: dict[str, MediaAsset] = {}

    def asset(name: str) -> uuid.UUID | None:
        if not name:
            return None
        if name not in files:
            files[name] = _asset(db, admin, p.name, name, z.read(f"{p.name}/{name}"), None)
        return files[name].id

    sound = _asset(db, admin, p.name, p.audio, z.read(f"{p.name}/{p.audio}"), p.seconds, p.audio_title, _media_folder(db, admin, p.exam, p.level)).id if p.audio else None

    for n, x in enumerate(p.questions, 1):
        q = question_service.create_question(db, admin, _input(p, x, sound, asset(x.image), f"Dari paket {p.name}"), source_type=SourceType.MANUAL,
                                             answer_origin=AnswerOrigin.USER_VERIFIED)
        db.add(QuestionBankRecordQuestion(question_id=q.id, record_id=record.id, origin="manual"))
        _finish(db, admin, q, n, x)
    db.flush()
    for dest in ("learning_material", "media_library"):
        res = qb.transfer(db, admin, TransferIn(record_ids=[record.id], destination=dest, idempotency_key=f"pack-{uuid.uuid4().hex}"))
        if res.failed:
            raise _err(409, "publish_failed", res.results[0].message or f"Paket {p.name} belum bisa diterbitkan.")
    audit.record(db, "exam_pack.added", admin.id, "question_bank_record", str(record.id), meta={"name": p.name, "questions": len(p.questions)})
    return PackOut(name=p.name, questions=len(p.questions), added=True, record_id=record.id)


def add(db: Session, admin: User, path: Path, replace: bool = False) -> list[PackOut]:
    f, z = _read(path)
    with z:
        return [_add(db, admin, z, p, replace) for p in f.packs]


def register(db: Session, admin: User, key: str, replace: bool = False) -> list[PackOut]:
    """Paket yang sudah diunggah browser langsung ke object storage. Berkasnya dihapus setelah dibaca."""
    if not key.startswith(curriculum_book.upload_prefix(admin.id)) or ".." in key:
        raise _err(403, "forbidden", "File bukan milik akun ini")
    storage = get_storage("s3")
    try:
        size, _ = storage.head(key)
    except StorageError as e:
        raise _err(404, "blob_not_found", "File upload tidak ditemukan. Ulangi upload.") from e
    try:
        if size > MAX_MB * 1024 * 1024:
            raise _err(413, "file_too_large", f"Ukuran file maksimal {MAX_MB} MB")
        with tempfile.TemporaryDirectory() as d:
            return add(db, admin, storage.download_to(key, Path(d) / "paket.zip"), replace)
    finally:
        try:
            storage.delete(key)
        except StorageError:
            pass


def _published():
    return (select(QuestionBankTransfer.id).where(QuestionBankTransfer.record_id == QuestionBankRecord.id, QuestionBankTransfer.destination == "learning_material",
                                                 QuestionBankTransfer.status.in_(("transferred", "outdated"))).exists())


def reviewing_audio(db: Session, asset_id: uuid.UUID) -> str | None:
    """Nama paket yang masih ditinjau dan memakai audio ini."""
    from app.models import Question
    return db.scalar(select(QuestionBankRecord.title).join(QuestionBankRecordQuestion, QuestionBankRecordQuestion.record_id == QuestionBankRecord.id)
                     .join(Question, Question.id == QuestionBankRecordQuestion.question_id)
                     .where(Question.audio_asset_id == asset_id, QuestionBankRecord.collection_key.like(f"{KEY}%"), ~_published()).limit(1))


def listed(db: Session, only: uuid.UUID | None = None) -> list[PackOut]:
    q = (select(QuestionBankRecord.id, QuestionBankRecord.title, func.count(QuestionBankRecordQuestion.question_id), QuestionBankRecord.jlpt_level, _published())
         .outerjoin(QuestionBankRecordQuestion, QuestionBankRecordQuestion.record_id == QuestionBankRecord.id)
         .where(QuestionBankRecord.collection_key.like(f"{KEY}%")).group_by(QuestionBankRecord.id).order_by(QuestionBankRecord.title))
    if only:
        q = q.where(QuestionBankRecord.id == only)
    rows = db.execute(q).all()
    parts: dict[uuid.UUID, list[Category]] = {}
    for rid, c in db.execute(select(ExamPackPart.record_id, ExamPackPart.category).where(ExamPackPart.record_id.in_([r[0] for r in rows]))):
        parts.setdefault(rid, []).append(Category(c))
    return [PackOut(name=t, questions=n, added=True, record_id=i, published=on, parts=[] if on else sorted(parts.get(i, []), key=list(Category).index),
                    **_shelf(t, lv)) for i, t, n, lv, on in rows]


def _pack(db: Session, rid: uuid.UUID) -> PackOut:
    out = listed(db, rid)
    if not out:
        raise _err(404, "not_found", "Paket tidak ditemukan.")
    return out[0]


def view(db: Session, rid: uuid.UUID) -> PackView:
    """Isi satu paket berurutan, untuk ditinjau sebelum dan sesudah terbit (docs/207)."""
    from app.models import Question, QuestionExplanation
    from app.models.enums import ExplanationKind
    pack = _pack(db, rid)
    rows = db.scalars(select(Question).join(QuestionBankRecordQuestion, QuestionBankRecordQuestion.question_id == Question.id)
                      .where(QuestionBankRecordQuestion.record_id == rid, Question.deleted_at.is_(None)).options(selectinload(Question.options))
                      .order_by(Question.question_order, Question.created_at)).all()
    notes: dict[uuid.UUID, list] = {}
    for e in db.scalars(select(QuestionExplanation).where(QuestionExplanation.question_id.in_([q.id for q in rows]))):
        notes.setdefault(e.question_id, []).append(e)
    items = []
    for n, q in enumerate(rows, 1):
        text = question_service._text_explanations(notes.get(q.id, []))
        tips = next((e.content.get("key_points") or [] for e in notes.get(q.id, [])
                     if e.kind == ExplanationKind.EXAM_STRATEGY and e.language == "id" and not e.content.get("stale")), [])
        options = sorted(q.options, key=lambda o: o.position)
        said, why = audio_script.heard(q.category == Category.LISTENING, q.effective_passage_ja, text.get("explanation"))
        items.append(PackItem(
            id=q.id, no=n, category=q.category, kind=q.question_type or "", prompt=q.prompt_ja or "", stem=q.stem_ja, target=q.target_text or "",
            passage=said or "", options=[o.text_ja for o in options], answer=next((i for i, o in enumerate(options, 1) if o.is_correct), 0),
            explanation=why or "", translation=text.get("translation_id") or "", tip=next((t for t in tips if t), ""), audio_asset_id=q.audio_asset_id,
            audio_start_ms=q.audio_start_ms, audio_end_ms=q.audio_end_ms, image_asset_id=q.image_asset_id))
    return PackView(**pack.model_dump(), items=items)


def question_ids(db: Session, rid: uuid.UUID) -> list[uuid.UUID]:
    from app.models import Question
    _pack(db, rid)
    return list(db.scalars(select(Question.id).join(QuestionBankRecordQuestion, QuestionBankRecordQuestion.question_id == Question.id)
                           .where(QuestionBankRecordQuestion.record_id == rid, Question.deleted_at.is_(None)).order_by(Question.question_order, Question.created_at)))


def set_published(db: Session, admin: User, rid: uuid.UUID, on: bool) -> PackOut:
    """Terbitkan paket ke siswa, atau tarik kembali ke tahap tinjau. Soal dan riwayat siswa tidak dihapus."""
    pack = _pack(db, rid)
    if pack.published == on:
        return pack
    if not on:      # ditarik = tidak ada satu kelas pun yang masih terlihat siswa
        db.execute(delete(ExamPackPart).where(ExamPackPart.record_id == rid))
    for dest in ("learning_material", "media_library"):
        res = qb.transfer(db, admin, TransferIn(record_ids=[rid], destination=dest, action="transfer" if on else "withdraw", idempotency_key=f"pack-{uuid.uuid4().hex}"))
        if res.failed:
            raise _err(409, "publish_failed", res.results[0].message or f"Paket {pack.name} belum bisa diterbitkan.")
    audit.record(db, "exam_pack.published" if on else "exam_pack.withdrawn", admin.id, "question_bank_record", str(rid), meta={"name": pack.name})
    return _pack(db, rid)


def set_part(db: Session, admin: User, rid: uuid.UUID, category: Category, on: bool) -> PackOut:
    """Terbitkan satu kelas ke Persiapan tanpa menerbitkan simulasinya, atau tarik lagi (docs/251)."""
    from app.models import Question
    pack = _pack(db, rid)
    if pack.published:
        raise _err(409, "already_published", f"{pack.name} sudah terbit lengkap, jadi semua kelasnya sudah ada di Persiapan.")
    if on == (category in pack.parts):
        return pack
    if on:
        if not db.scalar(select(func.count()).select_from(QuestionBankRecordQuestion).join(Question, Question.id == QuestionBankRecordQuestion.question_id)
                         .where(QuestionBankRecordQuestion.record_id == rid, Question.category == category, Question.deleted_at.is_(None))):
            raise _err(422, "empty_part", "Paket ini tidak punya soal di kelas itu.")
        db.add(ExamPackPart(record_id=rid, category=category.value, published_by=admin.id))
    else:
        db.execute(delete(ExamPackPart).where(ExamPackPart.record_id == rid, ExamPackPart.category == category.value))
    db.flush()
    audit.record(db, "exam_pack.part_published" if on else "exam_pack.part_withdrawn", admin.id, "question_bank_record", str(rid),
                 meta={"name": pack.name, "category": category.value})
    return _pack(db, rid)


def _shelf(name: str, level: int | None) -> dict:
    """Rak paketnya, dibaca dari namanya seperti di seluruh situs (exam_program): memuat JFT = JFT, selain itu JLPT di levelnya."""
    return {"exam": "jft", "level": None} if _JFT.search(name) else {"exam": "jlpt", "level": level}

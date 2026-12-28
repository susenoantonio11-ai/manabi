"""Paket simulasi ujian yang ditulis di luar situs (docs/193): satu ZIP berisi satu atau beberapa paket soal lengkap.

Satu paket menjadi satu koleksi Question Bank yang langsung terbit, jadi terdaftar di daftar paket Simulasi
(`exam_setup._packages`). Isi soal tidak ada di repo: semuanya dari ZIP yang diunggah akun official.
Paket dengan nama yang sudah ada tidak ditimpa.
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
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import MediaAsset, MediaFolder, User
from app.models.enums import AnswerOrigin, Category, MediaKind, SourceType, VerificationStatus
from app.models.question_bank import QuestionBankFolder, QuestionBankRecord, QuestionBankRecordQuestion
from app.schemas.question_bank import QBFolderIn, TransferIn
from app.schemas.questions import QuestionIn
from app.services import audit, curriculum_book, furigana, question_bank_service as qb, question_kind, question_service
from app.services.storage import StorageError, get_storage

FORMAT = "manabi-exam-pack/1"
MAX_MB = curriculum_book.MAX_MB
MAX_OPEN_MB = 600
MAX_PACKS = 60
FOLDERS = {"jft": ("Persiapan & Simulasi Ujian JFT", "Simulasi")}
AUDIO_FOLDER = {"jft": "JFT-choukai-Simulasi"}     # satu folder Media Library untuk audio semua paket (user 2026-12-28)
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
    level: int = Field(default=4, ge=1, le=5)   # rak di Learning Materials. JFT tidak punya kesetaraan resmi dengan JLPT, jadi hanya letak
    audio: str = ""                     # satu mp3 untuk semua soal mendengar paket ini
    audio_title: str = Field(default="", max_length=120)
    seconds: float | None = Field(default=None, gt=0, le=7200)
    questions: list[PackQuestion] = Field(min_length=10, max_length=120)

    @model_validator(mode="after")
    def _known(self):
        if not _NAME.fullmatch(self.name) or self.exam not in FOLDERS:
            raise ValueError("nama paket atau ujian tidak sah")
        heard = [q.clip for q in self.questions if q.clip]
        if bool(heard) != bool(self.audio) or (self.audio and not (_FILE.fullmatch(self.audio) and self.seconds)):
            raise ValueError("audio paket tidak sah")
        if any(c[1] > self.seconds * 1000 + 500 for c in heard):
            raise ValueError("potongan audio melewati panjang audionya")
        for q in self.questions:
            if q.kind not in question_kind.JFT[q.category.value]:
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


def _err(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, {"code": code, "message": message})


def _folder(db: Session, admin: User, exam: str) -> uuid.UUID:
    parent = None
    for name in FOLDERS[exam]:
        f = db.scalar(select(QuestionBankFolder).where(func.lower(QuestionBankFolder.name) == name.lower(),
                                                       QuestionBankFolder.parent_id.is_(None) if parent is None else QuestionBankFolder.parent_id == parent))
        parent = (f or qb.create_folder(db, admin, QBFolderIn(name=name, parent_id=parent))).id
    return parent


def _media_folder(db: Session, admin: User, exam: str) -> uuid.UUID:
    name = AUDIO_FOLDER[exam]
    f = db.scalar(select(MediaFolder).where(MediaFolder.owner_id == admin.id, MediaFolder.parent_id.is_(None), func.lower(MediaFolder.name) == name.lower()))
    if f is None:
        f = MediaFolder(owner_id=admin.id, name=name)
        db.add(f)
        db.flush()
    return f.id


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


def _add(db: Session, admin: User, z: zipfile.ZipFile, p: Pack) -> PackOut:
    old = db.scalar(select(QuestionBankRecord).where(func.lower(QuestionBankRecord.title) == p.name.lower()))
    if old is not None:
        n = db.scalar(select(func.count()).select_from(QuestionBankRecordQuestion).where(QuestionBankRecordQuestion.record_id == old.id))
        return PackOut(name=p.name, questions=n or 0, added=False, record_id=old.id)
    record, _ = qb.ensure_collection(db, admin.id, f"{KEY}{p.name.lower()}", p.name, admin.id, "exam_pack")
    record.jlpt_level, record.folder_id = p.level, _folder(db, admin, p.exam)
    files: dict[str, MediaAsset] = {}

    def asset(name: str) -> uuid.UUID | None:
        if not name:
            return None
        if name not in files:
            files[name] = _asset(db, admin, p.name, name, z.read(f"{p.name}/{name}"), None)
        return files[name].id

    sound = _asset(db, admin, p.name, p.audio, z.read(f"{p.name}/{p.audio}"), p.seconds, p.audio_title, _media_folder(db, admin, p.exam)).id if p.audio else None

    for n, x in enumerate(p.questions, 1):
        q = question_service.create_question(db, admin, QuestionIn(
            category=x.category, question_type=x.kind, prompt_ja=x.prompt, stem_ja=x.stem, target_text=x.target or None, passage_ja=x.passage or None,
            options=[{"text_ja": o} for o in x.options], correct_position=x.answer, translation_id=x.translation or None, explanation=x.why,
            verification_status=VerificationStatus.VERIFIED, audio_asset_id=sound if x.clip else None, image_asset_id=asset(x.image),
            change_note=f"Dari paket {p.name}"), source_type=SourceType.MANUAL, answer_origin=AnswerOrigin.USER_VERIFIED)
        q.question_order, q.source_question_number = n, str(n)
        if x.clip:
            q.audio_start_ms, q.audio_end_ms = x.clip
        db.add(QuestionBankRecordQuestion(question_id=q.id, record_id=record.id, origin="manual"))
        from app.models.enums import ContentOrigin, ExplanationKind
        from app.services.ai_service import _upsert
        _upsert(db, admin, q, ExplanationKind.FURIGANA, furigana.for_question(q.prompt_ja, q.stem_ja, q.passage_ja, x.options), ContentOrigin.ANALYZER, language="ja")
    db.flush()
    for dest in ("learning_material", "media_library"):
        res = qb.transfer(db, admin, TransferIn(record_ids=[record.id], destination=dest, idempotency_key=f"pack-{uuid.uuid4().hex}"))
        if res.failed:
            raise _err(409, "publish_failed", res.results[0].message or f"Paket {p.name} belum bisa diterbitkan.")
    audit.record(db, "exam_pack.added", admin.id, "question_bank_record", str(record.id), meta={"name": p.name, "questions": len(p.questions)})
    return PackOut(name=p.name, questions=len(p.questions), added=True, record_id=record.id)


def add(db: Session, admin: User, path: Path) -> list[PackOut]:
    f, z = _read(path)
    with z:
        return [_add(db, admin, z, p) for p in f.packs]


def register(db: Session, admin: User, key: str) -> list[PackOut]:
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
            return add(db, admin, storage.download_to(key, Path(d) / "paket.zip"))
    finally:
        try:
            storage.delete(key)
        except StorageError:
            pass


def listed(db: Session) -> list[PackOut]:
    rows = db.execute(select(QuestionBankRecord.id, QuestionBankRecord.title, func.count(QuestionBankRecordQuestion.question_id))
                      .outerjoin(QuestionBankRecordQuestion, QuestionBankRecordQuestion.record_id == QuestionBankRecord.id)
                      .where(QuestionBankRecord.collection_key.like(f"{KEY}%")).group_by(QuestionBankRecord.id).order_by(QuestionBankRecord.title)).all()
    return [PackOut(name=t, questions=n, added=True, record_id=i) for i, t, n in rows]

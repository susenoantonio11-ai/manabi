"""Paket simulasi ujian dari ZIP (docs/193). Hanya akun official."""
import tempfile
import uuid
from pathlib import Path as FilePath

from fastapi import APIRouter, File, HTTPException, Request, UploadFile, status
from pydantic import BaseModel, Field

from app.api.deps import AdminUser, DbSession
from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.models.enums import Category
from app.schemas.study_lang import StudyLang
from app.schemas.exam_setup import PrepNumber
from app.services import exam_pack as svc
from app.services import exam_setup
from app.services import question_bank_service as qb
from app.services import question_lang

router = APIRouter(prefix="/admin/exam-packs", tags=["exam-packs"])


class PackIn(BaseModel):
    key: str = Field(min_length=1, max_length=512)
    replace: bool = False       # ganti isi paket yang namanya sudah ada (docs/198)


@router.get("", response_model=list[svc.PackOut])
def packs(admin: AdminUser, db: DbSession):
    return svc.listed(db)


class PublishIn(BaseModel):
    published: bool


@router.get("/{record_id}", response_model=svc.PackView)
def pack(record_id: uuid.UUID, admin: AdminUser, db: DbSession):
    """Isi satu paket untuk ditinjau (docs/207)."""
    return svc.view(db, record_id)


@router.put("/{record_id}/published", response_model=svc.PackOut)
def publish(record_id: uuid.UUID, body: PublishIn, admin: AdminUser, db: DbSession):
    out = svc.set_published(db, admin, record_id, body.published)
    db.commit()
    return out


@router.put("/{record_id}/parts/{category}", response_model=svc.PackOut)
def publish_part(record_id: uuid.UUID, category: Category, body: PublishIn, admin: AdminUser, db: DbSession):
    """Satu kelas paket ini ke Persiapan, tanpa simulasinya (docs/251)."""
    out = svc.set_part(db, admin, record_id, category, body.published)
    db.commit()
    return out


@router.post("/{record_id}/numbers", response_model=list[PrepNumber])
def numbers(record_id: uuid.UUID, admin: AdminUser, db: DbSession):
    """Nomor paket Persiapan soal di koleksi atau materi ini. Soal yang baru terbit diberi nomor di sini."""
    out = exam_setup.numbers_of(db, qb.question_ids(db, record_id))
    db.commit()
    return out


@router.post("", response_model=list[svc.PackOut], status_code=status.HTTP_201_CREATED)
@limiter.limit("6/minute")
def register(request: Request, body: PackIn, admin: AdminUser, db: DbSession):
    out = svc.register(db, admin, body.key, body.replace)
    db.commit()
    return out


@router.post("/upload", response_model=list[svc.PackOut], status_code=status.HTTP_201_CREATED)
def upload_local(admin: AdminUser, db: DbSession, file: UploadFile = File(...), replace: bool = False):
    """HANYA development. Di produksi browser mengunggah langsung ke object storage."""
    if get_settings().resolved_storage_backend != "local":
        raise HTTPException(400, {"code": "use_blob_upload", "message": "Di server ini paket diunggah langsung ke object storage"})
    with tempfile.TemporaryDirectory() as d:
        path = FilePath(d) / "paket.zip"
        with path.open("wb") as f:
            while chunk := file.file.read(1024 * 1024):
                f.write(chunk)
        out = svc.add(db, admin, path, replace)
    db.commit()
    return out


class LangIn(BaseModel):
    lang: StudyLang


@router.get("/{record_id}/languages", response_model=question_lang.LangStatus)
def languages(record_id: uuid.UUID, admin: AdminUser, db: DbSession):
    """Berapa soal paket ini yang sudah siap di tiap bahasa siswa (docs/208)."""
    return question_lang.status(db, svc.question_ids(db, record_id))


@router.post("/{record_id}/languages", response_model=question_lang.LangState)
@limiter.limit("60/minute")
def make_language(request: Request, record_id: uuid.UUID, body: LangIn, admin: AdminUser, db: DbSession):
    """Terjemahkan beberapa soal berikutnya ke satu bahasa. Hasilnya tersimpan untuk semua siswa, jadi AI dibayar sekali."""
    out = question_lang.make(db, admin, svc.question_ids(db, record_id), body.lang)
    db.commit()
    return out

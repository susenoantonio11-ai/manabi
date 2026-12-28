"""Halaman Kurikulum di About MANABI (docs/139). Penjelasannya publik dan ada di frontend, isi buku lewat sini."""
import tempfile
import uuid
from pathlib import Path as FilePath
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Path, Query, Request, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.deps import AdminUser, DbSession, OptionalUser, require_student
from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.models import CurriculumBook, User
from app.models.enums import UserRole
from app.schemas.curriculum import (
    BookBlock,
    BookSlug,
    CurriculumAccessIn,
    CurriculumBookIn,
    CurriculumBookOut,
    CurriculumFileOut,
    CurriculumOut,
    DownloadAccessIn,
    DownloadKind,
    DownloadUrlOut,
)
from app.services import curriculum_book as svc
from app.services import grammar_book
from app.services.storage import get_storage

router = APIRouter(prefix="/site/curriculum", tags=["curriculum"])
admin_router = APIRouter(prefix="/admin/curriculum", tags=["curriculum"])
Name = Annotated[str, Path(pattern=r"^[a-z0-9-]{1,40}$")]


def _blocked(request: Request, db: Session, user: User | None) -> BookBlock | None:
    """Aturan siswa sama dengan fitur belajar lain (ID Siswa dan program aktif). Admin selalu boleh."""
    if svc.access(db) == "public":
        return None
    return _not_student(request, db, user)


def _not_student(request: Request, db: Session, user: User | None) -> BookBlock | None:
    if user is None:
        return "login_required"
    try:
        require_student(request, user, db)
    except HTTPException as e:
        return e.detail["code"]
    return None


def _may_download(request: Request, db: Session, user: User | None) -> bool:
    if user is None:
        return False
    return user.role == UserRole.ADMIN or (svc.download_access(db) == "students" and _not_student(request, db, user) is None)


@router.get("", response_model=CurriculumOut)
def curriculum(request: Request, user: OptionalUser, db: DbSession, slug: Annotated[BookSlug, Query(alias="book")] = svc.SLUG):
    book, blocked = svc.live(db, slug), _blocked(request, db, user)
    return CurriculumOut(version=book.id if book else None, access=svc.access(db), blocked=blocked, anchors=book.manifest["anchors"] if book and not blocked else {},
                         lessons=bool(book and svc.has_lessons(book)), download_access=svc.download_access(db), patterns=svc.patterns(book),
                         with_video=sorted(grammar_book.with_video(db)) if svc.patterns(book) else [], downloads=svc.downloads(db, user, slug) if _may_download(request, db, user) else None)


def may_download(request: Request, kind: DownloadKind, user: OptionalUser, db: DbSession) -> User:
    if not _may_download(request, db, user) or not svc.can_download(user, kind):
        raise HTTPException(403 if user else 401, {"code": "forbidden" if user else "login_required", "message": "Akun ini tidak bisa mengunduh berkas buku"})
    return user


Downloader = Annotated[User, Depends(may_download)]


@router.get("/downloads/{kind}", response_model=DownloadUrlOut)
@limiter.limit("20/minute")
def download(request: Request, kind: DownloadKind, user: Downloader, db: DbSession):
    return DownloadUrlOut(url=svc.download_url(db, svc.download(db, kind), user))


@router.get("/downloads/{kind}/file")
def download_local(kind: DownloadKind, user: Downloader, db: DbSession):
    """HANYA development. Di produksi berkasnya diambil langsung dari object storage."""
    f = svc.download(db, kind)
    if f.storage_backend != "local":
        raise HTTPException(404, {"code": "not_found", "message": "Berkas tidak ditemukan"})
    name, mime, *_ = svc.DOWNLOADS[kind]
    return FileResponse(get_storage("local").path_of(svc.download_key(db, f, user)), media_type=mime, filename=name)


def open_book(version: uuid.UUID, request: Request, user: OptionalUser, db: DbSession) -> CurriculumBook:
    if why := _blocked(request, db, user):
        raise HTTPException(401 if why == "login_required" else 403, {"code": why, "message": "Masuk sebagai siswa untuk membuka isi buku"})
    book = db.get(CurriculumBook, version)
    if book is None or not book.active:
        raise HTTPException(404, {"code": "book_changed", "message": "Buku ini sudah diganti edisi baru. Muat ulang halaman."})
    return book


OpenBook = Annotated[CurriculumBook, Depends(open_book)]


def _send(book: CurriculumBook, name: str, mime: str) -> Response:
    # Alamatnya memuat edisi, jadi isinya tidak pernah berubah. private: tidak boleh disimpan perantara.
    return Response(svc.read(book, name), media_type=mime, headers={"Cache-Control": "private, max-age=86400"})


@router.get("/{version}/style")
def style(book: OpenBook):
    return _send(book, "buku.css", "text/css")


@router.get("/{version}/class")
def class_lessons(book: OpenBook):
    """Isi buku untuk Smart Classroom: Introduce to Japanese (36 pertemuan huruf, 65 hari, letak suaranya, docs/142) pertemuan buku 読解 (docs/161), atau pertemuan buku Persiapan JFT-Basic A2 (docs/192)."""
    if not svc.has_lessons(book):
        raise HTTPException(404, {"code": "not_found", "message": "Paket buku ini belum memuat isi untuk Smart Classroom"})
    return _send(book, svc.LESSONS, "application/json")


@router.get("/{version}/sections/{sid}")
@limiter.limit("120/minute")
def section(request: Request, sid: Name, book: OpenBook):
    if not svc.has_section(book, sid):
        raise HTTPException(404, {"code": "not_found", "message": "Bagian buku tidak ditemukan"})
    return _send(book, f"bagian/{sid}.json", "application/json")


@router.get("/{version}/audio/{name}")
@limiter.limit("120/minute")
def audio(request: Request, name: Name, book: OpenBook):
    if not svc.has_audio(book, name):
        raise HTTPException(404, {"code": "not_found", "message": "Suara tidak ditemukan"})
    return _send(book, f"suara/{name}.mp3", "audio/mpeg")


@admin_router.get("", response_model=list[CurriculumBookOut])
def editions(admin: AdminUser, db: DbSession):
    return svc.editions(db)


@admin_router.put("/access", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("20/minute")
def set_access(request: Request, body: CurriculumAccessIn, admin: AdminUser, db: DbSession):
    svc.set_access(db, admin, body.access)
    db.commit()


@admin_router.put("/download-access", status_code=status.HTTP_204_NO_CONTENT)
@limiter.limit("20/minute")
def set_download_access(request: Request, body: DownloadAccessIn, admin: AdminUser, db: DbSession):
    svc.set_access(db, admin, body.access, svc.DOWNLOAD_KEY)
    db.commit()


@admin_router.put("/downloads/{kind}", response_model=list[CurriculumFileOut])
@limiter.limit("10/minute")
def put_download(request: Request, kind: DownloadKind, body: CurriculumBookIn, admin: AdminUser, db: DbSession):
    old = svc.register_download(db, admin, kind, body.key, body.filename)
    db.commit()
    svc.drop(old)
    return svc.downloads(db, admin, svc.book_of(kind))


@admin_router.post("/downloads/{kind}/upload", response_model=list[CurriculumFileOut])
def put_download_local(kind: DownloadKind, admin: AdminUser, db: DbSession, file: UploadFile = File(...)):
    """HANYA development. Di produksi browser mengunggah langsung ke object storage."""
    _local_only()
    old = svc.register_download_local(db, admin, kind, file.file.read(), file.filename or kind)
    db.commit()
    svc.drop(old)
    return svc.downloads(db, admin, svc.book_of(kind))


def _local_only() -> None:
    if get_settings().resolved_storage_backend != "local":
        raise HTTPException(400, {"code": "use_blob_upload", "message": "Di server ini buku diunggah langsung ke object storage"})


@admin_router.post("", response_model=CurriculumBookOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
def register(request: Request, body: CurriculumBookIn, admin: AdminUser, db: DbSession):
    book = svc.register(db, admin, body.key, body.filename)
    db.commit()
    return svc.out(book)


@admin_router.post("/upload", response_model=CurriculumBookOut, status_code=status.HTTP_201_CREATED)
def upload_local(admin: AdminUser, db: DbSession, file: UploadFile = File(...)):
    """HANYA development. Di produksi browser mengunggah langsung ke object storage."""
    _local_only()
    with tempfile.TemporaryDirectory() as d:
        path = FilePath(d) / "buku.zip"
        with path.open("wb") as f:
            while chunk := file.file.read(1024 * 1024):
                f.write(chunk)
        book = svc.register_local(db, admin, path, file.filename or "buku.zip")
    db.commit()
    return svc.out(book)


@admin_router.post("/{book_id}/use", response_model=CurriculumBookOut)
@limiter.limit("20/minute")
def use(request: Request, book_id: uuid.UUID, admin: AdminUser, db: DbSession):
    book = svc.use(db, admin, book_id)
    db.commit()
    return svc.out(book)

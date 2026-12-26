"""Buku kurikulum bersuara (docs/139). Akun official mengunggah satu paket ZIP `manabi-book/1`, isinya dipecah per bagian di
object storage, lalu dibuka siswa satu bagian demi satu bagian. Paket baru langsung tayang, edisi lama disimpan."""
import json
import re
import tempfile
import uuid
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import CurriculumBook, SiteSetting, User
from app.schemas.curriculum import CurriculumBookOut
from app.services import audit
from app.services.storage import StorageError, get_storage

SLUG = "introduce-to-japanese"  # satu-satunya buku sekarang
ACCESS_KEY = "curriculum_access"
FORMAT = "manabi-book/1"
MAX_MB = 200
MAX_OPEN_MB = 400  # ukuran setelah dibuka, supaya ZIP yang sengaja dibuat meledak ditolak
MAX_FILES = 1000
MIME = "application/zip"
_NAME = re.compile(r"[a-z0-9-]{1,40}")
# Isi paket ditampilkan sebagai HTML di situs, jadi tidak boleh membawa kode
_CODE = re.compile(r"<\s*(?:script|iframe|object|embed|link|meta|base|form)\b|[\s\"'/]on[a-z]+\s*=|javascript:", re.I)


def _err(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, detail={"code": code, "message": message})


def _bad(message: str) -> HTTPException:
    return _err(422, "book_rejected", message)


def upload_prefix(user_id: uuid.UUID) -> str:
    return f"curriculum-upload/{user_id}/"


def _base(book_id: uuid.UUID) -> str:
    return f"curriculum/{book_id}/"


# ---------- siapa yang boleh membuka ----------
def access(db: Session) -> str:
    row = db.get(SiteSetting, ACCESS_KEY)
    return row.value if row and row.value in ("students", "public") else "students"


def set_access(db: Session, user: User, value: str) -> None:
    row = db.get(SiteSetting, ACCESS_KEY)
    if row is None:
        row = SiteSetting(key=ACCESS_KEY, value=value)
        db.add(row)
    row.value, row.updated_by = value, user.id
    audit.record(db, "curriculum.access_set", user.id, "site_setting", ACCESS_KEY, meta={"access": value})


# ---------- membaca ----------
def live(db: Session) -> CurriculumBook | None:
    return db.scalar(select(CurriculumBook).where(CurriculumBook.slug == SLUG, CurriculumBook.active))


def read(book: CurriculumBook, name: str) -> bytes:
    try:
        return get_storage(book.storage_backend).get(_base(book.id) + name)
    except StorageError as e:
        raise _err(503, "storage_unavailable", "Isi buku tidak bisa dibaca dari penyimpanan") from e


def has_section(book: CurriculumBook, sid: str) -> bool:
    return any(s["id"] == sid for s in book.manifest["sections"])


def has_audio(book: CurriculumBook, name: str) -> bool:
    return name in book.manifest["audio"]


# ---------- mengunggah ----------
def _check(z: zipfile.ZipFile) -> dict:
    infos = z.infolist()
    if len(infos) > MAX_FILES or sum(i.file_size for i in infos) > MAX_OPEN_MB * 1024 * 1024:
        raise _bad("Isi paket terlalu besar")
    names = {i.filename for i in infos}
    try:
        m = json.loads(z.read("manabi-book.json"))
        sections = [{"id": s["id"], "title": str(s["title"])[:200]} for s in m["sections"]]
        audio, anchors = list(m["audio"]), dict(m["anchors"])
        head = {"slug": m["slug"], "title": str(m["title"])[:255], "edition": str(m["edition"])[:32]}
    except (KeyError, TypeError, ValueError) as e:
        raise _bad("Ini bukan paket buku MANABI (manabi-book.json tidak ada atau tidak lengkap)") from e
    if m.get("format") != FORMAT or head["slug"] != SLUG:
        raise _bad("Paket ini untuk buku atau format lain")
    ids = [s["id"] for s in sections]
    if not ids or not all(isinstance(x, str) and _NAME.fullmatch(x) for x in [*ids, *audio, *anchors]) or not set(anchors.values()) <= set(ids):
        raise _bad("Daftar bagian di paket ini tidak benar")
    missing = [n for n in ["buku.css", *(f"bagian/{i}.json" for i in ids), *(f"suara/{a}.mp3" for a in audio)] if n not in names]
    if missing:
        raise _bad(f"Paket tidak lengkap, {len(missing)} berkas tidak ada, misalnya {missing[0]}")
    for i in ids:
        try:
            part = json.loads(z.read(f"bagian/{i}.json"))
            text = part["html"] + part["symbols"]
        except (KeyError, TypeError, ValueError) as e:
            raise _bad(f"Bagian {i} tidak bisa dibaca") from e
        if _CODE.search(text):
            raise _bad(f"Bagian {i} memuat kode yang tidak diizinkan")
    if "<" in z.read("buku.css").decode("utf-8", "replace"):
        raise _bad("Gaya buku tidak bisa dibaca")
    return head | {"manifest": {"sections": sections, "audio": audio, "anchors": anchors}}


def _publish(db: Session, user: User, path: Path, filename: str, backend: str) -> CurriculumBook:
    try:
        z = zipfile.ZipFile(path)
    except zipfile.BadZipFile as e:
        raise _bad("Berkas ini bukan ZIP yang utuh. Unduh ulang paketnya, lalu coba lagi.") from e
    with z:
        try:
            facts = _check(z)
            book = CurriculumBook(id=uuid.uuid4(), filename=filename, size_bytes=path.stat().st_size, storage_backend=backend, created_by=user.id, **facts)
            storage, m = get_storage(backend), facts["manifest"]
            files = [("buku.css", "text/css"), *((f"bagian/{s['id']}.json", "application/json") for s in m["sections"]), *((f"suara/{a}.mp3", "audio/mpeg") for a in m["audio"])]
            with ThreadPoolExecutor(4) as pool:  # membaca ZIP bergantian (dijaga zipfile), menyimpannya bersamaan
                list(pool.map(lambda f: storage.put_at(_base(book.id) + f[0], z.read(f[0]), f[1]), files))
        except (zipfile.BadZipFile, RuntimeError, NotImplementedError) as e:
            if isinstance(e, StorageError):
                raise _err(503, "storage_unavailable", "Penyimpanan file tidak tersedia. Coba lagi.") from e
            raise _bad("Sebagian isi ZIP rusak. Unduh ulang paketnya, lalu coba lagi.") from e
    db.execute(update(CurriculumBook).where(CurriculumBook.slug == book.slug, CurriculumBook.active).values(active=False))
    db.add(book)
    audit.record(db, "curriculum.upload", user.id, "curriculum_book", str(book.id), meta={"edition": book.edition})
    db.flush()
    return book


def register(db: Session, user: User, key: str, filename: str) -> CurriculumBook:
    """Paket yang sudah diunggah browser langsung ke object storage. Paketnya dihapus setelah isinya dipecah."""
    if not key.startswith(upload_prefix(user.id)) or ".." in key:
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
            return _publish(db, user, storage.download_to(key, Path(d) / "buku.zip"), filename, "s3")
    finally:
        try:
            storage.delete(key)
        except StorageError:
            pass


def register_local(db: Session, user: User, path: Path, filename: str) -> CurriculumBook:
    """Hanya development (storage lokal)."""
    return _publish(db, user, path, filename, "local")


def out(b: CurriculumBook) -> CurriculumBookOut:
    return CurriculumBookOut(id=b.id, title=b.title, edition=b.edition, filename=b.filename, size_bytes=b.size_bytes, active=b.active, created_at=b.created_at,
                             sections=len(b.manifest["sections"]), audio=len(b.manifest["audio"]))


def editions(db: Session) -> list[CurriculumBookOut]:
    return [out(b) for b in db.scalars(select(CurriculumBook).order_by(CurriculumBook.active.desc(), CurriculumBook.created_at.desc()))]


def use(db: Session, user: User, book_id: uuid.UUID) -> CurriculumBook:
    b = db.get(CurriculumBook, book_id)
    if b is None:
        raise _err(404, "not_found", "Edisi buku tidak ditemukan")
    db.execute(update(CurriculumBook).where(CurriculumBook.slug == b.slug, CurriculumBook.active).values(active=False))
    b.active = True
    audit.record(db, "curriculum.use", user.id, "curriculum_book", str(b.id), meta={"edition": b.edition})
    db.flush()
    return b

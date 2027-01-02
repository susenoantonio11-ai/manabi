"""Buku kurikulum bersuara (docs/139, docs/144). Akun official mengunggah satu paket ZIP `manabi-book/1` untuk setiap buku, isinya
dipecah per bagian di object storage, lalu dibuka siswa satu bagian demi satu bagian. Paket baru langsung tayang, edisi lama disimpan."""
import json
import re
import tempfile
import threading
import uuid
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from fastapi import HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.models import CurriculumBook, CurriculumFile, SiteSetting, StudentAccount, User
from app.models.enums import UserRole
from app.schemas.curriculum import CurriculumBookOut, CurriculumFileOut
from app.services import audit, conversation_book, exam_book, grammar_book, reading_book
from app.services.storage import StorageError, get_storage, new_key

SLUG = "introduce-to-japanese"
BOOKS = (SLUG, *grammar_book.BOOKS, *reading_book.BOOKS, *exam_book.BOOKS, *conversation_book.BOOKS)
ACCESS_KEY = "curriculum_access"
DOWNLOAD_KEY = "curriculum_download"
# Nama berkas yang diterima pengunduh, jenisnya, dan tanda pengenal di awal isinya
DOWNLOADS = {
    "pdf": ("Introduce to Japanese - MANABI.pdf", "application/pdf", b"%pdf-", "Berkas ini bukan PDF"),
    "voiced": ("Introduce to Japanese - MANABI (bersuara).html", "text/html", b"<!doctype html", "Berkas ini bukan versi bersuara (.html)"),
}
# Awalan jenis berkas setiap buku berjilid: buku tata bahasa empat jilid (n4-), buku membaca dua jilid (d5-, docs/161), buku persiapan ujian satu jilid (jft-, docs/192), buku percakapan satu jilid (w5-, docs/248)
SETS = {f"n{level}": (slug, f"Bunpou N{level}", 4) for slug, level in grammar_book.BOOKS.items()} | {f"d{level}": (slug, f"Dokkai N{level}", reading_book.VOLUMES) for slug, level in reading_book.BOOKS.items()} | {prefix: (slug, "Persiapan JFT-Basic A2", exam_book.VOLUMES) for slug, prefix in exam_book.BOOKS.items()} | {f"w{level}": (slug, f"Kaiwa N{level}", conversation_book.VOLUMES) for slug, level in conversation_book.BOOKS.items()}
VOLUMES = [(prefix, n) for prefix, (_, _, count) in SETS.items() for n in range(1, count + 1)]
for _prefix, _n in VOLUMES:
    DOWNLOADS[f"{_prefix}-pdf-{_n}"] = (f"{SETS[_prefix][1]} jilid {_n} - MANABI.pdf", *DOWNLOADS["pdf"][1:])
    DOWNLOADS[f"{_prefix}-voiced-{_n}"] = (f"{SETS[_prefix][1]} jilid {_n} - MANABI (bersuara).html", *DOWNLOADS["voiced"][1:])
FORMAT = "manabi-book/1"
LESSONS = "kelas.json"  # isi untuk Smart Classroom (docs/142), boleh tidak ada di paket lama
LESSONS_FORMAT = "manabi-class/1"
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


def download_access(db: Session) -> str:
    """Siswa hanya bisa mengunduh PDF, dengan nama dan ID Siswa di setiap halamannya. Akun official selalu bisa mengunduh semuanya."""
    row = db.get(SiteSetting, DOWNLOAD_KEY)
    return "official" if row and row.value == "official" else "students"


def set_access(db: Session, user: User, value: str, key: str = ACCESS_KEY) -> None:
    row = db.get(SiteSetting, key)
    if row is None:
        row = SiteSetting(key=key, value=value)
        db.add(row)
    row.value, row.updated_by = value, user.id
    audit.record(db, "curriculum.access_set", user.id, "site_setting", key, meta={"access": value})


# ---------- membaca ----------
def live(db: Session, slug: str = SLUG) -> CurriculumBook | None:
    return db.scalar(select(CurriculumBook).where(CurriculumBook.slug == slug, CurriculumBook.active))


def read(book: CurriculumBook, name: str) -> bytes:
    try:
        return get_storage(book.storage_backend).get(_base(book.id) + name)
    except StorageError as e:
        raise _err(503, "storage_unavailable", "Isi buku tidak bisa dibaca dari penyimpanan") from e


def has_section(book: CurriculumBook, sid: str) -> bool:
    return any(s["id"] == sid for s in book.manifest["sections"])


def has_audio(book: CurriculumBook, name: str) -> bool:
    return name in book.manifest["audio"]


def has_lessons(book: CurriculumBook) -> bool:
    return bool(book.manifest.get("lessons"))


def patterns(book: CurriculumBook | None) -> list[dict]:
    return (book.manifest.get("patterns") or []) if book else []


# ---------- mengunggah ----------
def _check_lessons(raw: bytes, audio: list[str]) -> None:
    """Bentuk rincinya diperiksa halaman kelas. Di sini: harinya berurutan dan setiap suaranya ada di paket."""
    try:
        d = json.loads(raw)
        ok = d["format"] == LESSONS_FORMAT and [x["n"] for x in d["days"]] == list(range(1, len(d["days"]) + 1)) and d["days"] and isinstance(d["letters"], dict)
        sounds = {lang + n for n, x in d["sound"].items() for lang in ("j", "i") if x[lang]}
    except (AttributeError, KeyError, TypeError, ValueError) as e:
        raise _bad("Isi kelas di paket ini (kelas.json) tidak bisa dibaca") from e
    if not ok or not sounds <= set(audio):
        raise _bad("Isi kelas di paket ini (kelas.json) tidak lengkap")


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
    if m.get("format") != FORMAT or head["slug"] not in BOOKS:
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
    if lessons := head["slug"] == SLUG and LESSONS in names:
        _check_lessons(z.read(LESSONS), audio)
    if head["slug"] in reading_book.BOOKS:
        if LESSONS not in names:
            raise _bad(f"Paket tidak lengkap, {LESSONS} tidak ada")
        try:
            reading_book.parse(z.read(LESSONS))
        except ValueError as e:
            raise _bad(f"Isi kelas di paket ini ({LESSONS}) tidak bisa dibaca") from e
        lessons = True
    if head["slug"] in exam_book.BOOKS:
        if LESSONS not in names:
            raise _bad(f"Paket tidak lengkap, {LESSONS} tidak ada")
        try:
            exam_book.parse(z.read(LESSONS), audio)
        except ValueError as e:
            raise _bad(f"Isi kelas di paket ini ({LESSONS}) tidak bisa dibaca") from e
        lessons = True
    if head["slug"] in conversation_book.BOOKS:
        if LESSONS not in names:
            raise _bad(f"Paket tidak lengkap, {LESSONS} tidak ada")
        try:
            conversation_book.parse(z.read(LESSONS), audio, ids)
        except ValueError as e:
            raise _bad(f"Isi kelas di paket ini ({LESSONS}) tidak bisa dibaca") from e
        lessons = True
    manifest = {"sections": sections, "audio": audio, "anchors": anchors, "lessons": lessons}
    if head["slug"] in grammar_book.BOOKS:
        if grammar_book.FILE not in names:
            raise _bad(f"Paket tidak lengkap, {grammar_book.FILE} tidak ada")
        manifest["teacher"] = True
        try:
            grammar_book.parse(z.read(grammar_book.FILE))
        except ValueError as e:
            raise _bad(f"Isi untuk kelas dan guru di paket ini ({grammar_book.FILE}) tidak bisa dibaca") from e
    return head | {"manifest": manifest}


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
            files = [("buku.css", "text/css"), *((f"bagian/{s['id']}.json", "application/json") for s in m["sections"]), *((f"suara/{a}.mp3", "audio/mpeg") for a in m["audio"]), *([(LESSONS, "application/json")] if m["lessons"] else []), *([(grammar_book.FILE, "application/json")] if m.get("teacher") else [])]
            with ThreadPoolExecutor(4) as pool:  # membaca ZIP bergantian (dijaga zipfile), menyimpannya bersamaan
                list(pool.map(lambda f: storage.put_at(_base(book.id) + f[0], z.read(f[0]), f[1]), files))
            teacher = grammar_book.parse(z.read(grammar_book.FILE)) if m.get("teacher") else None
        except (zipfile.BadZipFile, RuntimeError, NotImplementedError) as e:
            if isinstance(e, StorageError):
                raise _err(503, "storage_unavailable", "Penyimpanan file tidak tersedia. Coba lagi.") from e
            raise _bad("Sebagian isi ZIP rusak. Unduh ulang paketnya, lalu coba lagi.") from e
    db.execute(update(CurriculumBook).where(CurriculumBook.slug == book.slug, CurriculumBook.active).values(active=False))
    db.add(book)
    if teacher:
        book.manifest = {**book.manifest, "patterns": grammar_book.sync(db, user, book.slug, teacher)}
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
    return CurriculumBookOut(id=b.id, slug=b.slug, title=b.title, edition=b.edition, filename=b.filename, size_bytes=b.size_bytes, active=b.active, created_at=b.created_at,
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


# ---------- berkas utuh untuk diunduh ----------
STUDENT_KINDS = ("pdf", *(f"{prefix}-pdf-{n}" for prefix, n in VOLUMES))  # versi bersuara tidak bisa ditandai per siswa, jadi hanya untuk akun official
_stamping = threading.Lock()  # PyMuPDF tidak aman dipakai beberapa thread sekaligus, dan satu buku memakai sekitar 300 MB memori


def can_download(user: User, kind: str) -> bool:
    return user.role == UserRole.ADMIN or kind in STUDENT_KINDS


def downloads(db: Session, user: User, slug: str = SLUG) -> list[CurriculumFileOut]:
    found = {f.kind: f for f in db.scalars(select(CurriculumFile))}
    mine = [k for k in DOWNLOADS if book_of(k) == slug]
    return [CurriculumFileOut(kind=k, filename=f.filename, size_bytes=f.size_bytes, updated_at=f.updated_at) for k in mine if (f := found.get(k)) and can_download(user, k)]


def book_of(kind: str) -> str:
    prefix = kind.split("-")[0]
    return SETS[prefix][0] if prefix in SETS else SLUG


def download(db: Session, kind: str) -> CurriculumFile:
    f = db.get(CurriculumFile, kind)
    if f is None:
        raise _err(404, "not_found", "Berkas ini belum diunggah")
    return f


def stamp(pdf: bytes, text: str) -> bytes:
    """Satu baris kecil di tepi bawah setiap halaman."""
    import pymupdf

    with _stamping, pymupdf.open(stream=pdf, filetype="pdf") as doc:
        font, size = pymupdf.Font("cjk"), 7  # memuat huruf Latin dan Jepang
        width = font.text_length(text, size)
        for page in doc:
            page.wrap_contents()  # sebagian PDF meninggalkan skala sendiri, tulisannya bisa mengecil dan pindah tempat
            line = pymupdf.TextWriter(page.rect)
            line.append(((page.rect.width - width) / 2, page.rect.height - size), text, font=font, fontsize=size)
            line.write_text(page)
        return doc.tobytes(deflate=True)


def _own_copy(db: Session, f: CurriculumFile, user: User) -> str:
    """PDF milik satu siswa, dibuat sekali untuk setiap berkas dan disimpan sampai bukunya diganti."""
    student = db.scalar(select(StudentAccount).where(StudentAccount.user_id == user.id))
    who = f"{student.full_name}, {student.student_id}" if student else user.display_name
    folder = f"curriculum-copy/{user.id}/{'' if f.kind == 'pdf' else f.kind + '/'}"
    key = f"{folder}{uuid.uuid5(uuid.NAMESPACE_URL, f'{f.key} {who}')}.pdf"
    storage = get_storage(f.storage_backend)
    try:
        storage.head(key)
        return key
    except StorageError:
        pass
    try:
        data = stamp(storage.get(f.key), f"{who}. Salinan pribadi, dilarang disebarkan. © MANABI")
        for old in storage.keys(folder) if f.storage_backend == "s3" else ():
            if "/" not in old.removeprefix(folder):  # salinan jilid lain ada di folder di bawahnya
                storage.delete(old)
        storage.put_at(key, data, "application/pdf")
    except StorageError as e:
        raise _err(503, "storage_unavailable", "Penyimpanan file tidak tersedia. Coba lagi.") from e
    return key


def download_key(db: Session, f: CurriculumFile, user: User) -> str:
    return f.key if user.role == UserRole.ADMIN else _own_copy(db, f, user)


def download_url(db: Session, f: CurriculumFile, user: User) -> str:
    if f.storage_backend != "s3":  # hanya development
        return f"/api/v1/site/curriculum/downloads/{f.kind}/file"
    key = download_key(db, f, user)
    name, mime, *_ = DOWNLOADS[f.kind]
    try:
        return get_storage("s3").presign_get(key, name, mime, attachment=True)
    except StorageError as e:
        raise _err(503, "storage_unavailable", "Penyimpanan file tidak tersedia. Coba lagi.") from e


def _save_download(db: Session, user: User, kind: str, filename: str, size: int, head: bytes, key: str, backend: str) -> tuple[str, str] | None:
    """Mengembalikan berkas lama yang harus dihapus setelah commit."""
    *_, magic, wrong = DOWNLOADS[kind]
    if not head.lstrip(b"\xef\xbb\xbf \r\n").lower().startswith(magic):
        raise _bad(wrong)
    if size > MAX_MB * 1024 * 1024:
        raise _err(413, "file_too_large", f"Ukuran file maksimal {MAX_MB} MB")
    f = db.get(CurriculumFile, kind)
    old = (f.storage_backend, f.key) if f and f.key != key else None
    if f is None:
        f = CurriculumFile(kind=kind)
        db.add(f)
    f.filename, f.size_bytes, f.storage_backend, f.key, f.created_by, f.updated_at = filename, size, backend, key, user.id, func.now()
    audit.record(db, "curriculum.download_upload", user.id, "curriculum_file", kind, meta={"filename": filename, "size_bytes": size})
    db.flush()
    return old


def register_download(db: Session, user: User, kind: str, key: str, filename: str) -> tuple[str, str] | None:
    if not key.startswith(upload_prefix(user.id)) or ".." in key:
        raise _err(403, "forbidden", "File bukan milik akun ini")
    storage = get_storage("s3")
    try:
        size, _ = storage.head(key)
        head = storage.read_head(key)
    except StorageError as e:
        raise _err(404, "blob_not_found", "File upload tidak ditemukan. Ulangi upload.") from e
    try:
        return _save_download(db, user, kind, filename, size, head, key, "s3")
    except HTTPException:
        drop(("s3", key))
        raise


def register_download_local(db: Session, user: User, kind: str, data: bytes, filename: str) -> tuple[str, str] | None:
    """Hanya development (storage lokal)."""
    key = new_key(upload_prefix(user.id), filename)
    get_storage("local").put_at(key, data)
    return _save_download(db, user, kind, filename, len(data), data[:64], key, "local")


def drop(old: tuple[str, str] | None) -> None:
    if old:
        try:
            get_storage(old[0]).delete(old[1])
        except StorageError:
            pass  # berkas yatim tidak mengganggu siapa pun

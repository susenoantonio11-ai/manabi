"""Berkas materi untuk papan video HeyGen (docs/75): diunggah admin -> dibaca -> dicocokkan dengan ucapan -> papan tersusun sendiri.

Berkas teks dibaca backend, halaman berupa gambar dibaca OCR di AI Worker (pekerjaan `manabi.ocr_document` yang sama dengan
dokumen Content Studio). Semua status ada di kolom explainer_videos.board_material:
  {id, filename, size, key, ocr_key, status: reading|ready|failed, error, warnings, pages, lines, ai, before, proposal, ...}
Video yang sudah tayang tidak berubah sendiri: papan barunya menjadi `proposal` yang disimpan admin setelah diperiksa."""
import logging
import re
import time
import uuid
from datetime import UTC, datetime, timedelta

import httpx
from fastapi import HTTPException
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.ai.board_notes import BOARD_NOTES_SYSTEM, BOARD_NOTES_VERSION, BoardNotes, prompt
from app.core.config import get_settings
from app.models import AuditLog, ExplainerVideo, User
from app.schemas.explainer_video import BoardMaterialOut
from app.services import audit, board_assistant, board_points, board_sync, material_reader, video_board
from app.services.document_reader import DocumentReadError
from app.services.explainer_service import RETRY_CODES, _err
from app.services.storage import StorageError, get_storage, safe_name

log = logging.getLogger("app.board_material")
MAX_MB = 50
STALE = timedelta(minutes=10)      # OCR sudah mulai lalu diam
WAITING = timedelta(hours=2)       # belum mulai: jalur dokumen mungkin sedang membaca dokumen panjang
READING = timedelta(minutes=3)     # pembacaan di backend terputus, mis. server dimulai ulang
RETRY = timedelta(minutes=1)
MAX_ATTEMPTS = 4
DONE = ("review", "approved", "rejected")


def prefix(user_id: uuid.UUID) -> str:
    return f"board/{user_id}/"


def _now() -> str:
    return datetime.now(UTC).isoformat()


def _age(m: dict) -> timedelta:
    return datetime.now(UTC) - datetime.fromisoformat(m["seen_at"])


def _set(x: ExplainerVideo, **changes) -> dict:
    x.board_material = {**(x.board_material or {}), **changes}  # JSONB: selalu objek baru supaya tersimpan
    return x.board_material


def _locked(db: Session, vid: uuid.UUID) -> ExplainerVideo | None:
    return db.scalar(select(ExplainerVideo).where(ExplainerVideo.id == vid).with_for_update().execution_options(populate_existing=True))


def reading(x: ExplainerVideo) -> bool:
    return bool(x.board_material) and x.board_material["status"] == "reading"


def text_of(x: ExplainerVideo) -> str:
    m = x.board_material
    return "\n".join(p["text"] for p in m["pages"]) if m and m["status"] == "ready" else ""


# ------------------------------------------------------------------ unggah

def _attach(db: Session, user: User, vid: uuid.UUID, backend: str, key: str, filename: str, size: int) -> tuple[ExplainerVideo, list[str]]:
    x = _locked(db, vid)
    if x is None or x.status == "archived":
        raise _err(409, "not_editable", "Video ini sudah diganti, jadi berkas materinya tidak bisa ditambah")
    old = files(x)
    before = (x.board_material or {}).get("before")
    x.board_material = {"id": uuid.uuid4().hex, "by": str(user.id), "backend": backend, "key": key, "ocr_key": None, "filename": filename[:255], "size": size,
                        "status": "reading", "error": None, "warnings": [], "pages": [], "lines": [], "ai": None, "before": before, "proposal": None,
                        "run": 0, "attempts": 0, "seen_at": _now()}
    audit.record(db, "explainer_video.board_material", user.id, "explainer_video", str(x.id))
    return x, old


def attach(db: Session, user: User, vid: uuid.UUID, pathname: str, filename: str) -> tuple[ExplainerVideo, list[str]]:
    if not pathname.startswith(prefix(user.id)) or ".." in pathname:
        raise _err(403, "forbidden", "File bukan milik akun ini")
    try:
        size, _ = get_storage("s3").head(pathname)
    except StorageError as e:
        raise _err(404, "blob_not_found", "File upload tidak ditemukan. Ulangi upload.") from e
    if not 0 < size <= MAX_MB * 1024 * 1024:
        get_storage("s3").delete(pathname)
        raise _err(413, "file_too_large", f"Ukuran berkas materi maksimal {MAX_MB} MB dan tidak boleh kosong")
    return _attach(db, user, vid, "s3", pathname, filename, size)


def attach_local(db: Session, user: User, vid: uuid.UUID, filename: str, data: bytes) -> tuple[ExplainerVideo, list[str]]:
    """Hanya development (storage lokal)."""
    key = get_storage("local").put(user.id, safe_name(filename), data, prefix=prefix(user.id))
    return _attach(db, user, vid, "local", key, filename, len(data))


def files(x: ExplainerVideo) -> list[str]:
    m = x.board_material or {}
    return [k for k in (m.get("key"), m.get("ocr_key")) if k]


def detach(db: Session, user: User, vid: uuid.UUID) -> tuple[ExplainerVideo, str, list[str]]:
    """Hapus berkas materi. Papan yang belum tayang kembali seperti sebelum materi dipakai."""
    x = _locked(db, vid)
    if x is None or not x.board_material:
        raise _err(404, "not_found", "Video ini tidak punya berkas materi")
    m, old = x.board_material, files(x)
    if m.get("before") and x.status in ("review", "rejected"):
        x.scenes, x.captions = m["before"]["scenes"], m["before"]["captions"]
        x.source = {k: v for k, v in x.source.items() if k != "board_examples"}
        board_points.start(x)
    x.board_material = None
    audit.record(db, "explainer_video.board_material_delete", user.id, "explainer_video", str(x.id))
    return x, m["backend"], old


# ------------------------------------------------------------------ membaca berkas

def read_later(vid: uuid.UUID) -> None:
    """Latar belakang setelah unggah: baca berkasnya, lalu susun papan. Gagal = alasan yang ditulis ke admin."""
    from app.db.session import SessionLocal
    with SessionLocal() as db:
        x = db.get(ExplainerVideo, vid)
        if x is None or not reading(x):
            return
        m = x.board_material
        db.commit()  # berkas besar butuh beberapa detik, transaksi jangan ditahan
        found, error, made = None, None, None
        try:
            st = get_storage(m["backend"])
            found = material_reader.read(st.get(m["key"]), m["filename"])
            if found.pdf:
                made = f"explainer-videos/{vid}/materi-{m['id']}.pdf"
                st.put_at(made, found.pdf, "application/pdf")
        except DocumentReadError as e:
            error = str(e)
        except StorageError:
            error = "Berkas materi belum bisa diambil dari penyimpanan. Unggah ulang berkasnya."
        except Exception as e:  # noqa: BLE001 - satu berkas aneh tidak boleh membuat statusnya menggantung
            log.exception("Materi video %s gagal dibaca: %s", vid, type(e).__name__)
            error = "Berkas materi tidak bisa dibaca. Simpan ulang sebagai PDF lalu unggah lagi."
        x = _locked(db, vid)
        if x is None or not reading(x) or x.board_material["id"] != m["id"]:
            return  # sudah diganti atau dihapus
        if error:
            _set(x, status="failed", error=error)
        else:
            _set(x, ocr_key=made, warnings=found.warnings, pages=[{**p, "scan": p["page"] in found.scans and not p["text"], "done": bool(p["text"]) or p["page"] not in found.scans} for p in found.pages])
            _ready(db, x)
        db.commit()
        if reading(x):
            dispatch(db, x)
    settle(vid)


def _left(m: dict) -> list[int]:
    return [i for i, p in enumerate(m["pages"]) if not p["done"]]


def _ready(db: Session, x: ExplainerVideo) -> None:
    m = x.board_material
    if _left(m):
        return
    if not board_sync.pieces(m["pages"]):
        _set(x, status="failed", error="Tulisan di berkas ini tidak terbaca. Pakai foto yang lebih jelas atau berkas aslinya.")
        return
    _set(x, status="ready", error=None)
    apply(db, x)


def dispatch(db: Session, x: ExplainerVideo) -> None:
    """Halaman bergambar dibaca AI Worker. Tanpa worker (development) dibaca Tesseract di sini."""
    s = get_settings()
    if not s.remote_worker_enabled:
        return _ocr_here(db, x.id)
    m = _set(x, run=max(int(time.time()), x.board_material["run"] + 1), attempts=x.board_material["attempts"] + 1, started=False, seen_at=_now())
    db.commit()  # worker bisa langsung menghubungi balik
    ok = False
    try:
        r = httpx.post(f"{s.ai_worker_url.rstrip('/')}/v1/documents", json={"job_id": str(x.id), "run": m["run"], "kind": "board"},
                       headers={"Authorization": f"Bearer {s.ai_worker_token.get_secret_value()}"}, timeout=s.ai_worker_dispatch_timeout)
        ok = r.status_code in (200, 202)
    except httpx.HTTPError as e:
        log.warning("Worker tidak bisa dihubungi untuk materi %s: %s", x.id, type(e).__name__)
    if not ok:
        x = _locked(db, x.id)
        if x and x.board_material and x.board_material["run"] == m["run"]:
            _set(x, attempts=m["attempts"] - 1, seen_at=(datetime.now(UTC) - WAITING + RETRY).isoformat())
        db.commit()


def _ocr_here(db: Session, vid: uuid.UUID) -> None:
    from app.services import local_ocr
    x = db.get(ExplainerVideo, vid)
    m = x.board_material
    data = get_storage(m["backend"]).get(m["ocr_key"] or m["key"])
    for i in _left(m):
        try:
            text, error = local_ocr.ocr_page(data, "application/pdf", m["pages"][i]["page"]).text, None
        except local_ocr.LocalOcrError as e:
            text, error = "", str(e)
        _page(db, x, i, text, error)
    db.commit()


def _page(db: Session, x: ExplainerVideo, index: int, text: str, error: str | None) -> None:
    m = x.board_material
    if not (0 <= index < len(m["pages"])) or m["pages"][index]["done"]:
        return
    pages = [dict(p) for p in m["pages"]]
    pages[index].update(text=text[:20000], done=True)
    warnings = [*m["warnings"], f"Halaman {pages[index]['page']} tidak terbaca: {error}"[:300]] if error else m["warnings"]
    _set(x, pages=pages, warnings=warnings, seen_at=_now(), started=True)
    _ready(db, x)


def _run(db: Session, vid: uuid.UUID, run: int) -> ExplainerVideo:
    x = _locked(db, vid)
    if x is None or not reading(x) or x.board_material["run"] != run:
        raise _err(409, "stale_run", "Percobaan ini sudah tidak berlaku")
    return x


def ocr_job(db: Session, vid: uuid.UUID, run: int) -> dict:
    x = _run(db, vid, run)
    m = _set(x, started=True, seen_at=_now())
    try:
        url = get_storage(m["backend"]).presign_get(m["ocr_key"] or m["key"], mime="application/pdf")
    except (StorageError, AttributeError) as e:
        raise _err(503, "storage_unavailable", "Object storage tidak tersedia") from e
    return {"mime_type": "application/pdf", "storage_backend": m["backend"], "url": url, "pages": [{"index": i, "page": m["pages"][i]["page"]} for i in _left(m)]}


def ocr_page(db: Session, vid: uuid.UUID, run: int, index: int, text: str, error: str | None) -> bool:
    """Hasil OCR satu halaman. True = semua halaman sudah terbaca."""
    x = _run(db, vid, run)
    _page(db, x, index, text, error)
    return not reading(x)


def ocr_failed(db: Session, vid: uuid.UUID, run: int, message: str) -> None:
    _set(_run(db, vid, run), status="failed", error=f"Berkas materi belum bisa dibaca: {message}"[:500])


def ensure(db: Session, x: ExplainerVideo) -> None:
    """Dipanggil saat status dibaca: lanjutkan pembacaan yang terputus."""
    if not reading(x):
        return
    m = x.board_material
    if not m["pages"]:
        if _age(m) > READING:
            if m["attempts"] >= MAX_ATTEMPTS:
                _set(x, status="failed", error="Berkas materi gagal dibaca berulang kali. Simpan ulang sebagai PDF lalu unggah lagi.")
                db.commit()
                return
            _set(x, attempts=m["attempts"] + 1, seen_at=_now())
            db.commit()
            read_later(x.id)
            db.refresh(x)
    elif get_settings().remote_worker_enabled and _age(m) > (STALE if m.get("started") else WAITING):
        if m["attempts"] >= MAX_ATTEMPTS:
            _set(x, status="failed", error="Pembacaan gambar berhenti berulang kali. Unggah ulang berkasnya.")
            db.commit()
        else:
            dispatch(db, x)


# ------------------------------------------------------------------ menyusun papan

def apply(db: Session, x: ExplainerVideo, *, fresh: bool = False) -> bool:
    """Susun papan dari materi dan ucapan. fresh = videonya baru selesai diproses, jadi papan dari ucapan baru saja dibuat."""
    from app.services import explainer_video as ev
    m = x.board_material
    if not m or m["status"] != "ready" or x.status not in DONE or not x.heard:
        return False
    items = board_sync.pieces(m["pages"])
    lines, report = board_sync.align(items, x.heard)
    scenes, captions, used = video_board.build(x.source, lines, ev.scripts_for(db, x), x.lang)
    if used is None:
        scenes = board_sync.sections(scenes, captions, items, video_board._scene)
    report, notes = board_sync.place_notes(report, x.heard, board_sync.by_label(report, x.heard))
    x.source = {**x.source, "board_examples": [i["text"] for i in items if i["kind"] == "example" and video_board.japanese(i["text"])]}
    # Nama pola sudah menjadi judul papan, jadi tidak dicari lagi di ucapan
    report = [{**r, "state": "same", "start": 0.0} if r["state"] == "missing" and board_sync.role(r, x.source["heading"]) == "title" else r for r in report]
    captions = ev._captions(board_sync.mark(captions + notes, report, x.source["heading"]), x)
    if not board_points.from_file(captions):  # tidak satu pun baris materi terdengar: poinnya dipilih dari ucapan
        captions = ev._captions(board_points.pick(captions, scenes, x.source), x)
    if x.status == "approved":
        _set(x, proposal={"scenes": scenes, "captions": captions})
    else:
        _set(x, before={"scenes": x.scenes, "captions": x.captions} if fresh or not m.get("before") else m["before"], proposal=None)
        x.scenes, x.captions, x.points = scenes, captions, None
    if x.board_ai and not board_assistant.waiting(x):  # berkas materi yang dipilih terakhir menggantikan papan dari AI
        x.board_ai = None
    _set(x, rules=board_sync.VERSION, lines=report, ai="wait" if any(r["state"] == "missing" for r in report) else "done")
    return True


def sync(db: Session, user: User, vid: uuid.UUID) -> ExplainerVideo:
    """Susun ulang papan dari materi yang sama, mis. setelah AI diaktifkan."""
    x = _locked(db, vid)
    if x is None or not x.board_material:
        raise _err(404, "not_found", "Video ini tidak punya berkas materi")
    if not apply(db, x):
        raise _err(409, "not_ready", "Tunggu sampai video dan berkas materinya selesai dibaca")
    audit.record(db, "explainer_video.board_sync", user.id, "explainer_video", str(x.id))
    return x


def outdated(db: Session) -> list[uuid.UUID]:
    """Papan yang disusun dengan cara lama. Yang belum tayang dan belum diedit disusun ulang dari materi yang sama. Yang tayang atau
    sudah diedit tulisannya tidak diubah, hanya dipilih mana yang poin materi (docs/78). Hasilnya nomor video untuk renew_later."""
    from app.services import explainer_video as ev
    V = ExplainerVideo
    m = V.board_material
    rows = db.scalars(select(V).where(V.status.in_(DONE), V.fixes == [], or_(V.board_ai.is_(None), V.board_ai["auto"].as_boolean()), m["status"].astext == "ready",
                                      or_(m["rules"].astext.is_(None), m["rules"].astext != str(board_sync.VERSION))).with_for_update(skip_locked=True)).all()
    for x in rows:
        if x.status == "approved" or _edited(db, x) or not apply(db, x):
            x.captions = ev._captions(board_sync.mark(x.captions, x.board_material["lines"], x.source["heading"]), x)
            _set(x, rules=board_sync.VERSION)
    db.commit()
    return [x.id for x in rows]


def _edited(db: Session, x: ExplainerVideo) -> bool:
    return db.scalar(select(AuditLog.id).where(AuditLog.entity_id == str(x.id), AuditLog.action == "explainer_video.edit").limit(1)) is not None


def renew_later(vid: uuid.UUID) -> None:
    """Latar belakang setelah outdated(): catatan AI, lalu versi perbaikan yang papannya disalin dari papan lama."""
    from app.db.session import SessionLocal
    from app.services import explainer_video as ev
    notes_later(vid)
    with SessionLocal() as db:
        p = db.get(ExplainerVideo, vid)
        for x in db.scalars(select(ExplainerVideo).where(ExplainerVideo.parent_id == vid, ExplainerVideo.status.in_(DONE)).with_for_update()):
            at = min((f["start"] for f in x.fixes if f["action"] != "drop"), default=0)
            if p is None or not at:
                continue
            if x.status == "approved" or _edited(db, x):  # tulisannya milik admin, hanya dipilih mana yang poin materi
                early = [{**r, "start": r["start"] if r["start"] is not None and r["start"] < at - 0.05 else None} for r in p.board_material["lines"]]
                x.captions = ev._captions(board_sync.mark(x.captions, early, x.source["heading"]), x)
                continue
            # Sebelum kalimat yang diperbaiki, waktu dan ucapannya sama dengan video asalnya
            x.scenes = [s for s in p.scenes if s["start"] < at - 0.05] + [s for s in x.scenes if s["start"] >= at - 0.05]
            x.captions = [c for c in p.captions if c["start"] < at - 0.05] + [c for c in x.captions if c["start"] >= at - 0.05]
        db.commit()


def notes_later(vid: uuid.UUID) -> None:
    """Latar belakang: baris yang dibahas dengan kata lain dicari AI. AI hanya menunjuk kalimatnya, tulisannya tetap dari materi."""
    from app.db.session import SessionLocal
    from app.services import explainer_video as ev
    from app.services.ai_service import _call
    with SessionLocal() as db:
        x = db.get(ExplainerVideo, vid)
        m = x.board_material if x else None
        if not m or m.get("ai") != "wait":
            return
        user = db.get(User, uuid.UUID(m["by"]))
        todo = [(i, r["text"]) for i, r in enumerate(m["lines"]) if r["state"] == "missing" and not (r["kind"] == "example" and video_board.japanese(r["text"]))][:80]
        heard = x.heard
        pairs: list[tuple[int, int]] = []
        state = "done"
        try:
            if user is None:
                raise _err(503, "ai_disabled", "Akun pengunggah tidak ada")
            for last in (False, True):  # jawaban yang terpotong atau rusak dicoba sekali lagi
                try:
                    res, _ = _call(db, user, system=BOARD_NOTES_SYSTEM, content=prompt([(i + 1, t) for i, t in todo], [h["text"] for h in heard]),
                                   schema=BoardNotes, prompt_version=BOARD_NOTES_VERSION, purpose="board_notes")
                    break
                except HTTPException as e:
                    if last or getattr(e, "ai_code", None) not in RETRY_CODES:
                        raise
            asked = {i for i, _ in todo}
            pairs = [(p.line - 1, p.sentence - 1) for p in res.pairs if p.line - 1 in asked and p.sentence > 0]
        except HTTPException as e:  # AI mati atau kuota habis: barisnya tetap dilaporkan sebagai belum cocok
            log.warning("Catatan papan video %s tanpa AI: %s", vid, e.detail)
            db.rollback()
            state = "off"
        db.commit()
        x = _locked(db, vid)
        now = x.board_material if x else None
        if not now or now["id"] != m["id"] or now["lines"] != m["lines"]:
            return
        report, notes = board_sync.place_notes(now["lines"], heard, pairs)
        if notes:
            def add(old: list[dict]) -> list[dict]:
                return ev._captions(board_sync.mark(old + notes, report, x.source["heading"]), x)
            if now["proposal"]:
                _set(x, proposal={**now["proposal"], "captions": add(now["proposal"]["captions"])})
            elif x.status in ("review", "rejected"):
                x.captions = add(x.captions)
            else:
                report = now["lines"]  # sudah disetujui sementara AI bekerja: papan tayang tidak diubah diam-diam
        _set(x, lines=report, ai=state)
        db.commit()


def settle(vid: uuid.UUID) -> None:
    """Pekerjaan setelah video atau materinya selesai, berurutan karena saling memakai hasilnya."""
    from app.services import explainer_video as ev
    ev.fill_later(vid)
    notes_later(vid)
    board_assistant.later(vid)
    board_points.later(vid)
    ev.closing_later(vid)


def out(x: ExplainerVideo) -> BoardMaterialOut | None:
    m = x.board_material
    if not m:
        return None
    pages = m["pages"]
    return BoardMaterialOut(filename=m["filename"], size_bytes=m["size"], status=m["status"], error=m["error"], warnings=m["warnings"], ai=m["ai"],
                            pages=len(pages), read=sum(p["done"] for p in pages), queued=m["status"] == "reading" and m["run"] > 0 and not m.get("started"), lines=m["lines"], proposal=m["proposal"])


def clean_name(name: str) -> str:
    return re.sub(r"[\x00-\x1f/\\]+", " ", name).strip()[:255] or "materi"

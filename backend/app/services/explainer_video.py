"""Video avatar di papan Pembahasan (docs/65): unggah (admin) -> diproses AI Worker -> ditinjau -> tayang ke siswa.

Ucapan avatar dan papan selalu sama (user 2026-12-22): admin menulis satu naskah per bagian, naskah itu dibacakan
HeyGen, dan kalimat yang sama tampil di papan pada detik saat terdengar. Hasil dengar mesin disimpan terpisah untuk
memeriksa kecocokannya. Hanya soal, pilihan, dan kunci yang diambil dari Question Bank."""
import logging
import uuid
from datetime import UTC, datetime, timedelta

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import ExplainerVideo, LessonExplainer, User
from app.models.enums import MediaKind
from app.schemas.explainer import Issue, MaterialIn
from app.schemas.explainer_video import DoneIn, Match, ScriptIn, VideoAdminOut, VideoItem, VideoOut, VideoPatch
from app.services import audit, media_service, video_board
from app.services.explainer_frame import fixed, framed
from app.services.explainer_service import MAX_SECONDS, _clean, _err, _hash, _keys_match, _stale, _tok, build_source
from app.services.storage import StorageError, get_storage, media_prefix, safe_name

log = logging.getLogger("app.explainer_video")
STALE = timedelta(minutes=20)      # sudah mulai lalu diam selama ini: kirim ulang
WAITING = timedelta(hours=2)       # belum mulai: worker mungkin masih mengerjakan transkripsi panjang di antrean
RETRY = timedelta(minutes=1)       # worker tidak bisa dihubungi: coba lagi setelah ini
MAX_ATTEMPTS = 4
MIN_MATCH = 75                     # persen, di bawah ini harus diperiksa admin sebelum tayang
URL_TTL = 4 * 3600                 # satu video bisa dijeda lama lalu digeser, tautan 15 menit terlalu pendek


def _now() -> datetime:
    return datetime.now(UTC)


def get(db: Session, vid: uuid.UUID) -> ExplainerVideo:
    x = db.get(ExplainerVideo, vid)
    if x is None:
        raise _err(404, "not_found", "Video tidak ditemukan")
    return x


# ------------------------------------------------------------------ naskah per bagian

def _draft(db: Session, key: str, lang: str) -> ExplainerVideo | None:
    return db.scalar(select(ExplainerVideo).where(ExplainerVideo.target_key == key, ExplainerVideo.lang == lang, ExplainerVideo.status == "draft")
                     .order_by(ExplainerVideo.created_at.desc()).limit(1))


def _scripts(db: Session, key: str) -> list[LessonExplainer]:
    """Naskah pembahasan untuk materi ini, yang tayang lebih dulu."""
    return list(db.scalars(select(LessonExplainer).where(
        LessonExplainer.target_key == key, LessonExplainer.status.in_(("approved", "review")))
        .order_by(LessonExplainer.reviewed_at.desc().nulls_last(), LessonExplainer.created_at.desc())))


def _parts(scenes: list[dict], lang: str) -> list[dict]:
    """Adegan naskah pembahasan menjadi bagian naskah video. Opening dan penutup selalu Jepang (docs/62)."""
    return [{"kind": s["kind"], "ref": s.get("ref"), "focus_option": s.get("focus_option"), "order": list(s.get("order") or []),
             "text": s["say"].get("ja" if s["kind"] in ("opening", "closing") else lang) or ""} for s in scenes]


def draft(db: Session, user: User, key: str, lang: str, material: MaterialIn | None) -> ExplainerVideo:
    """Naskah per bagian yang siap diedit. Diisi dari naskah pembahasan, atau kerangka dari materi bila belum ada."""
    if x := _draft(db, key, lang):
        return x
    source = build_source(db, user, key, material)
    if scripts := _scripts(db, key):
        script = _parts(framed(scripts[0].scenes), lang)
    else:
        first = {"ja": f"今日のテーマは「{source['heading']}」です。", "id": f"Hari ini kita belajar 「{source['heading']}」.", "en": f"Today we study 「{source['heading']}」."}[lang]
        rows = [("intro", None, first), ("pattern", None, "")]
        rows += [("example", n, e["ja"]) for n, e in enumerate(source["examples"][:3], 1)] + [("summary", None, "")]
        script = _parts([fixed("opening")], lang) + [{"kind": k, "ref": r, "focus_option": None, "order": [], "text": t} for k, r, t in rows] + _parts([fixed("closing")], lang)
    x = ExplainerVideo(target_key=key, title=source["title"], lang=lang, status="draft", source=source, source_hash=_hash(source), filename="", size_bytes=0,
                       mime_type="", storage_backend="", script=script, scenes=[], captions=[], heard=[], created_by=user.id)
    db.add(x)
    db.flush()
    return x


def save_script(db: Session, user: User, vid: uuid.UUID, body: ScriptIn) -> ExplainerVideo:
    x = get(db, vid)
    if x.status != "draft":
        raise _err(409, "not_editable", "Naskah ini sudah menjadi video. Ubah teksnya di urutan papan.")
    x.script = [{**p.model_dump(), "text": _clean(p.text)} for p in body.parts]
    audit.record(db, "explainer_video.script", user.id, "explainer_video", str(x.id))
    return x


# ------------------------------------------------------------------ unggah dan proses

def _create(db: Session, user: User, key: str, lang: str, material: MaterialIn | None, filename: str, **file) -> ExplainerVideo:
    source = build_source(db, user, key, material)
    x = _draft(db, key, lang)  # naskah yang sudah ditulis menjadi milik video ini
    if x is None:
        x = ExplainerVideo(target_key=key, lang=lang, script=[], scenes=[], captions=[], heard=[], created_by=user.id)
        db.add(x)
    for k, v in {"title": source["title"], "status": "processing", "source": source, "source_hash": _hash(source), "filename": filename[:255], **file}.items():
        setattr(x, k, v)
    db.flush()
    audit.record(db, "explainer_video.upload", user.id, "explainer_video", str(x.id), meta={"key": key, "lang": lang})
    return x


def register(db: Session, user: User, key: str, lang: str, material: MaterialIn | None, pathname: str, filename: str) -> ExplainerVideo:
    if media_service.classify(filename)[0] != MediaKind.VIDEO:
        raise _err(415, "unsupported_media", "Unggah file video: mp4, mov, atau webm")
    if db.scalar(select(ExplainerVideo.id).where(ExplainerVideo.original_key == pathname)) is not None:
        raise _err(409, "already_registered", "File ini sudah terdaftar")
    backend, _, mime, size = media_service.verified_upload(db, user, pathname, filename)
    return _create(db, user, key, lang, material, filename, storage_backend=backend, original_key=pathname, mime_type=mime, size_bytes=size)


def register_local(db: Session, user: User, key: str, lang: str, material: MaterialIn | None, filename: str, data: bytes) -> ExplainerVideo:
    """Hanya development (storage lokal)."""
    kind, mime = media_service.classify(filename)
    if kind != MediaKind.VIDEO or not media_service.sniff_ok(data, mime):
        raise _err(415, "unsupported_media", "Unggah file video: mp4, mov, atau webm")
    stored = get_storage("local").put(user.id, safe_name(filename), data, prefix=media_prefix(user.id))
    return _create(db, user, key, lang, material, filename, storage_backend="local", original_key=stored, mime_type=mime, size_bytes=len(data))


def dispatch(db: Session, x: ExplainerVideo) -> None:
    """Kirim ke AI Worker. Gagal terkirim bukan kegagalan video: dicoba lagi saat admin melihat statusnya."""
    s = get_settings()
    if not s.remote_worker_enabled or x.status != "processing":
        return
    x.run += 1
    x.attempts += 1
    x.progress = 0
    x.seen_at = _now()
    db.commit()  # worker bisa langsung menghubungi balik sebelum balasan HTTP diterima
    ok = False
    try:
        r = httpx.post(f"{s.ai_worker_url.rstrip('/')}/v1/explainer-videos", json={"job_id": str(x.id), "run": x.run},
                       headers={"Authorization": f"Bearer {s.ai_worker_token.get_secret_value()}"}, timeout=s.ai_worker_dispatch_timeout)
        ok = r.status_code in (200, 202)
    except httpx.HTTPError as e:
        log.warning("Worker tidak bisa dihubungi untuk video %s: %s", x.id, type(e).__name__)
    if not ok:
        db.refresh(x)
        x.attempts -= 1  # belum sampai, jadi tidak dihitung sebagai percobaan
        x.seen_at = _now() - WAITING + RETRY
        db.commit()


def ensure(db: Session, x: ExplainerVideo) -> None:
    """Dipanggil saat status dibaca: kirim ulang video yang workernya diam terlalu lama."""
    if x.status != "processing" or not get_settings().remote_worker_enabled:
        return
    if x.seen_at and x.seen_at > _now() - (STALE if x.progress else WAITING):
        return
    if x.attempts >= MAX_ATTEMPTS:
        x.status, x.error = "failed", "Pemrosesan berhenti berulang kali. Coba proses ulang."
        db.commit()
        return
    dispatch(db, x)


def retry(db: Session, user: User, vid: uuid.UUID) -> ExplainerVideo:
    x = get(db, vid)
    if x.status not in ("failed", "review", "rejected"):
        raise _err(409, "not_retryable", "Video ini tidak bisa diproses ulang sekarang")
    x.status, x.error, x.progress = "processing", None, 0
    x.attempts = 0  # nomor run tetap naik supaya worker tidak menganggapnya kiriman ganda
    audit.record(db, "explainer_video.retry", user.id, "explainer_video", str(x.id))
    return x


def running(db: Session, vid: uuid.UUID, run: int) -> ExplainerVideo:
    """Baris untuk callback worker. Percobaan lama ditolak 409 supaya hasilnya tidak menimpa yang baru."""
    x = db.scalar(select(ExplainerVideo).where(ExplainerVideo.id == vid).with_for_update())
    if x is None or x.status != "processing" or x.run != run:
        raise _err(409, "stale_run", "Percobaan ini sudah tidak berlaku")
    x.seen_at = _now()
    return x


def spelling(x: ExplainerVideo) -> str:
    """Contoh ejaan dari materi untuk pengenal suara, supaya istilah dan kanjinya ditulis benar."""
    s = x.source
    ex = " ".join(e["ja"] for e in s["examples"][:2])
    if x.lang == "ja":
        head = f"皆さん、こんにちは。マナビ先生です。今日のテーマは「{s['heading']}」です。意味と接続、例文を説明します。"
    elif x.lang == "id":
        head = f"Halo semuanya, saya Manabi Sensei. Hari ini kita belajar {s['heading']}. Contoh:"
    else:
        head = f"Hello everyone, I am Manabi Sensei. Today we study {s['heading']}. Example:"
    return f"{head} {ex}"[:220]


def result_key(x: ExplainerVideo) -> str:
    return f"explainer-videos/{x.id}/{x.run}.mp4"


def job(db: Session, vid: uuid.UUID, run: int) -> dict:
    x = running(db, vid, run)
    st = get_storage(x.storage_backend)
    if x.storage_backend != "s3":
        raise _err(503, "storage_unavailable", "Worker hanya memproses video di object storage")
    try:
        return {"url": st.presign_get(x.original_key, mime=x.mime_type), "lang": x.lang, "max_seconds": MAX_SECONDS, "prompt": spelling(x),
                "upload": st.presign_upload(result_key(x), "video/mp4", media_service.VIDEO_MAX_MB * 1024 * 1024, ttl=3 * 3600)}
    except StorageError as e:
        raise _err(503, "storage_unavailable", "Object storage tidak tersedia") from e


def finish(db: Session, x: ExplainerVideo, body: DoneIn) -> None:
    key = result_key(x)
    try:
        size, _ = get_storage(x.storage_backend).head(key)
    except StorageError as e:
        raise _err(503, "result_missing", "Hasil video belum tersimpan") from e
    if size <= 0:
        raise _err(503, "result_missing", "Hasil video kosong")
    old = x.video_key
    x.video_key, x.width, x.height, x.duration, x.keyed = key, body.width, body.height, body.duration, body.keyed
    segments = [s.model_dump() for s in body.segments if s.text.strip()]
    scripts = [x.script] if x.script else [_parts(framed(s.scenes), x.lang) for s in _scripts(db, x.target_key)]
    scenes, captions, used = video_board.build(x.source, segments, scripts, x.lang)
    x.script = used or x.script
    x.scenes, x.captions, x.heard = scenes, _captions(captions, x), segments
    x.status, x.progress, x.error = "review", 100, None
    if old and old != key:
        _remove(x.storage_backend, old)


def fail(x: ExplainerVideo, message: str) -> None:
    x.status, x.error = "failed", message.strip()[:500] or "Video gagal diproses"


def _captions(items: list[dict], x: ExplainerVideo) -> list[dict]:
    """Kalimat yang diucapkan sekaligus ditulis di papan. big = contoh kalimat dari materi, ditulis besar."""
    out = []
    examples = [video_board.norm(e["ja"], "ja") for e in x.source["examples"]]
    for c in sorted(items, key=lambda c: c["start"]):
        if text := _clean(c["text"]):
            out.append({"start": round(c["start"], 2), "end": round(max(c["start"], c["end"]), 2), "text": text,
                        "tokens": _tok(text) if x.lang == "ja" else [],
                        "big": x.lang == "ja" and any(video_board.same(e, video_board.norm(text, "ja")) >= 0.75 for e in examples)})
    return out


# ------------------------------------------------------------------ tinjauan

def compare(x: ExplainerVideo) -> list[Match]:
    """Kecocokan teks papan dengan yang didengar mesin, per bagian."""
    return [Match(**m) for m in video_board.compare(x.scenes, x.captions, x.heard, x.lang)]


def check(x: ExplainerVideo, match: list[Match] | None = None) -> list[Issue]:
    out: list[Issue] = []
    match = compare(x) if match is None else match

    def add(level: str, n: int | None, msg: str) -> None:
        out.append(Issue(level=level, scene=n, message=msg))

    if not x.scenes:
        add("error", None, "Urutan papan kosong")
        return out
    s = x.source
    pools = {"question": s["questions"], "arrange": s["questions"], "answer": s["questions"]}
    before = -1.0
    for n, sc in enumerate(x.scenes, 1):
        kind, ref = sc["kind"], sc.get("ref")
        if sc["start"] <= before:
            add("error", n, "Waktu mulai harus lebih besar dari papan sebelumnya")
        before = max(before, sc["start"])
        if x.duration and sc["start"] >= x.duration:
            add("error", n, "Waktu mulai melewati akhir video")
        if kind in pools and (not ref or ref > len(pools[kind])):
            add("error", n, "Nomor soal tidak ada di materi")
            continue
        if kind == "answer" and sc.get("focus_option") not in (None, s["questions"][ref - 1]["answer"]):
            add("error", n, f"Jawaban di papan berbeda dari kunci Question Bank ({s['questions'][ref - 1]['answer']})")
        if kind == "arrange":
            q = s["questions"][ref - 1]
            if not q["arrange"] or sorted(sc["order"]) != list(range(1, len(q["options"]) + 1)):
                add("error", n, "Urutan susunan harus memuat semua pilihan satu kali")
            elif sc["order"][q["arrange"]["star"] - 1] != q["answer"]:
                add("error", n, "Pilihan di tanda bintang berbeda dari kunci Question Bank")
    if not x.captions:
        add("error", None, "Teks ucapan kosong, jadi papan tidak bisa menampilkan penjelasan yang diucapkan avatar")
        return out
    for n, (sc, m) in enumerate(zip(x.scenes, match, strict=True), 1):
        if m.score is not None and m.score < MIN_MATCH and not sc.get("checked"):
            add("error", n, f"Teks papan baru {m.score}% cocok dengan ucapan avatar. Pakai ucapan video, perbaiki teksnya, atau centang sudah didengarkan bila memang sama.")
    said = "".join(video_board.norm(c["text"], x.lang) for c in x.captions)
    for p in x.script:
        if p["kind"] in ("opening", "closing"):
            continue
        for line in video_board.sentences(p["text"]):
            if video_board.same(video_board.norm(line, x.lang), said) < 0.6:
                add("warn", None, f"Kalimat naskah ini tidak terdengar di video, jadi tidak ditulis di papan: {line}")
    add("warn", None, "Putar videonya sampai selesai sebelum menyetujui.")
    if not x.keyed:
        add("warn", None, "Latar video tidak polos, jadi tampil dalam bingkai. Untuk figur yang menyatu dengan papan, buat ulang dengan latar putih polos.")
    return out


def admin_out(db: Session, user: User, x: ExplainerVideo) -> VideoAdminOut:
    ready = x.status in ("review", "approved", "rejected")
    match = compare(x) if ready else []
    return VideoAdminOut(**_out(x).model_dump(), status=x.status, filename=x.filename, size_bytes=x.size_bytes, progress=x.progress, error=x.error,
                         issues=check(x, match) if ready else [], script=x.script, heard=x.heard, match=match,
                         stale=ready and _stale(db, user, x), created_at=x.created_at)


def list_admin(db: Session, key: str | None) -> list[VideoItem]:
    stmt = select(ExplainerVideo).where(ExplainerVideo.status != "archived").order_by(ExplainerVideo.created_at.desc()).limit(200)
    rows = list(db.scalars(stmt.where(ExplainerVideo.target_key == key) if key else stmt))
    for x in rows:
        ensure(db, x)
    return [VideoItem(id=x.id, key=x.target_key, title=x.title, lang=x.lang, status=x.status, progress=x.progress, created_at=x.created_at) for x in rows]


def _validate(db: Session, x: ExplainerVideo) -> None:
    if bad := next((i for i in check(x) if i.level == "error"), None):
        raise _err(409, "video_invalid", f"Belum disimpan. {f'Papan {bad.scene}: ' if bad.scene else ''}{bad.message}")
    if not _keys_match(db, x):
        raise _err(409, "answer_changed", "Kunci di Question Bank sudah berubah. Unggah ulang video ini.")


def update(db: Session, user: User, vid: uuid.UUID, body: VideoPatch) -> ExplainerVideo:
    """Sama dengan naskah (docs/62): video tayang tetap tayang dengan isi baru, perubahan yang salah ditolak."""
    x = get(db, vid)
    if x.status not in ("review", "rejected", "approved"):
        raise _err(409, "not_editable", "Video ini tidak bisa diedit")
    x.scenes = [s.model_dump() for s in body.scenes]
    x.captions = _captions([c.model_dump() for c in body.captions], x)
    audit.record(db, "explainer_video.edit", user.id, "explainer_video", str(x.id))
    if x.status == "approved":
        _validate(db, x)
        x.reviewed_by, x.reviewed_at = user.id, _now()
    elif body.publish:
        approve(db, user, vid)
    else:
        x.status = "review"
    return x


def approve(db: Session, user: User, vid: uuid.UUID) -> ExplainerVideo:
    x = get(db, vid)
    if x.status not in ("review", "rejected"):
        raise _err(409, "not_reviewable", "Video ini tidak sedang menunggu persetujuan")
    _validate(db, x)
    for old in db.scalars(select(ExplainerVideo).where(ExplainerVideo.target_key == x.target_key, ExplainerVideo.lang == x.lang,
                                                       ExplainerVideo.status == "approved")):
        old.status = "archived"
    db.flush()
    x.status, x.reviewed_by, x.reviewed_at = "approved", user.id, _now()
    audit.record(db, "explainer_video.approve", user.id, "explainer_video", str(x.id), meta={"key": x.target_key, "lang": x.lang})
    return x


def reject(db: Session, user: User, vid: uuid.UUID) -> ExplainerVideo:
    x = get(db, vid)
    if x.status not in ("review", "approved"):
        raise _err(409, "not_reviewable", "Video ini tidak bisa ditarik")
    x.status, x.reviewed_by, x.reviewed_at = "rejected", user.id, _now()
    audit.record(db, "explainer_video.reject", user.id, "explainer_video", str(x.id))
    return x


def _remove(backend: str, *keys: str | None) -> None:
    for k in filter(None, keys):
        try:
            get_storage(backend).delete(k)
        except StorageError as e:
            log.warning("Berkas video tidak terhapus: %s", e)


def delete(db: Session, user: User, vid: uuid.UUID) -> tuple[str, str, str | None]:
    x = get(db, vid)
    files = (x.storage_backend, x.original_key, x.video_key)
    audit.record(db, "explainer_video.delete", user.id, "explainer_video", str(x.id), meta={"key": x.target_key})
    db.delete(x)
    return files


# ------------------------------------------------------------------ siswa

def _out(x: ExplainerVideo) -> VideoOut:
    return VideoOut(id=x.id, key=x.target_key, title=x.title, lang=x.lang, source=x.source, scenes=x.scenes, captions=x.captions,
                    width=x.width, height=x.height, duration=x.duration, keyed=x.keyed)


def published(db: Session, keys: list[str]) -> list[VideoOut]:
    rows = db.scalars(select(ExplainerVideo).where(ExplainerVideo.target_key.in_(keys), ExplainerVideo.status == "approved"))
    return [_out(x) for x in sorted(rows, key=lambda x: (keys.index(x.target_key), x.lang)) if _keys_match(db, x)]


def playable(db: Session, vid: uuid.UUID, *, admin: bool) -> ExplainerVideo:
    x = get(db, vid)
    if not x.video_key or (not admin and (x.status != "approved" or not _keys_match(db, x))):
        raise _err(404, "not_found", "Video tidak ditemukan")
    return x


def url(x: ExplainerVideo) -> str:
    if x.storage_backend != "s3":
        return f"/api/v1/study/explainers/videos/{x.id}/file"  # development
    try:
        return get_storage("s3").presign_get(x.video_key, mime="video/mp4", ttl=URL_TTL)
    except StorageError as e:
        raise _err(503, "storage_unavailable", "Object storage tidak tersedia") from e

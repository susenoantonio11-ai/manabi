"""Video avatar di papan Pembahasan (docs/65): unggah (admin) -> diproses AI Worker -> ditinjau -> tayang ke siswa.

Ucapan avatar dan papan selalu sama (user 2026-12-22): admin menulis satu naskah per bagian, naskah itu dibacakan
HeyGen, dan kalimat yang sama tampil di papan pada detik saat terdengar. Hasil dengar mesin disimpan terpisah untuk
memeriksa kecocokannya. Hanya soal, pilihan, dan kunci yang diambil dari Question Bank."""
import logging
import re
import uuid
from datetime import UTC, datetime, timedelta

import httpx
from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import ExplainerVideo, LessonExplainer, User
from app.models.enums import MediaKind, VerificationStatus
from app.schemas.explainer import Issue, MaterialIn
from app.schemas.explainer_video import DoneIn, FixIn, Match, ReadyScript, ScriptIn, VideoAdminOut, VideoItem, VideoOut, VideoPatch
from app.services import audit, board_assistant, board_material, board_points, board_script, gestures, grammar_book, lesson_pattern, media_service, pattern_tips, script_marks, speech, spoken_script, tts, video_board, video_download, video_maker
from app.services.explainer_frame import CLOSING, FIXED, fixed, framed
from app.services.explainer_service import AI_WRITTEN, MAX_SECONDS, NO_KOTSU, _clean, _err, _hash, _keys_match, _stale, _tipped, _tok, build_source
from app.services.storage import StorageError, get_storage, media_prefix, safe_name

log = logging.getLogger("app.explainer_video")
STALE = timedelta(minutes=5)       # worker memberi kabar tiap beberapa detik. Diam selama ini = berhenti, kirim ulang
WAITING = timedelta(hours=2)       # belum mulai: worker mungkin masih mengerjakan transkripsi panjang di antrean
RETRY = timedelta(minutes=1)       # worker tidak bisa dihubungi: coba lagi setelah ini
MAX_ATTEMPTS = 4
MIN_MATCH = 75                     # persen, di bawah ini harus diperiksa admin sebelum tayang
LOOK = 5                           # sama dengan sensei_video.LOOK, video di bawah versi ini dirapikan ulang otomatis
MAX_REDO = 3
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
    """Naskah yang sedang ditulis. Perbaikan gestur (docs/95) bukan naskah baru, jadi tidak ikut."""
    return db.scalar(select(ExplainerVideo).where(ExplainerVideo.target_key == key, ExplainerVideo.lang == lang, ExplainerVideo.status == "draft",
                                                  ExplainerVideo.gen["repair"].astext.is_(None))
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


def scripts_for(db: Session, x: ExplainerVideo) -> list[list[dict]]:
    """Naskah yang mungkin dibacakan video ini."""
    return [x.script] if x.script else [_parts(framed(s.scenes), x.lang) for s in _scripts(db, x.target_key)]


def _greeted(script: list[dict]) -> list[dict]:
    """Naskah yang belum direkam selalu memakai salam tetap yang berlaku sekarang, walau dibuat sebelum salamnya diubah."""
    return [_part(p, fixed(p["kind"])["say"]["ja"]) if p["kind"] in FIXED else p for p in script]


def _part(p: dict, text: str) -> dict:
    """Bagian naskah dengan kalimat ini. Tag dari `rich` ikut disimpan selama kalimatnya sama (docs/86)."""
    text, marks = _clean(text), script_marks.split(_clean(p.get("rich") or ""))
    same = "".join(v for k, v in marks if k == "say").replace(" ", "") == text.replace(" ", "")
    return {**{k: v for k, v in p.items() if k != "rich"}, "text": text,
            **({"rich": script_marks.write(marks)} if same and any(k != "say" for k, _ in marks) else {})}


def _meaning(s: dict, lang: str) -> str:
    """Arti dan rumus dari materi. Versi Jepang ditulis guru, karena materi hanya menyimpan arti Indonesia dan Inggris."""
    if lang == "ja" or not s["meaning"][lang]:
        return ""
    out = f"{'Artinya' if lang == 'id' else 'It means'}: {s['meaning'][lang].rstrip('.')}."
    return f"{out} {'Rumusnya' if lang == 'id' else 'The form is'}: {s['formation'].rstrip('.')}." if s["formation"] else out


def _example(e: dict, lang: str) -> str:
    return e["ja"] if lang == "ja" or not e.get(lang) else f"{e['ja']} {'Artinya' if lang == 'id' else 'It means'}: {e[lang]}"


def _book_draft(db: Session, key: str) -> ExplainerVideo | None:
    return db.scalar(select(ExplainerVideo).where(ExplainerVideo.target_key == key, ExplainerVideo.status == "draft", ExplainerVideo.gen["book"].astext == "true")
                     .order_by(ExplainerVideo.created_at.desc()).limit(1))


def _said(lines: list[str]) -> float:
    return sum(float(v) if k == "pause" else speech.seconds(v, "id") if k == "say" else 0 for line in lines for k, v in script_marks.split(line))


def _whole(lines: list[str], source: dict) -> list[str]:
    """Naskah buku mengikuti penjelasan materinya (docs/236): inti materi yang belum diucapkan ditambahkan, paling lama `LIMIT` detik (docs/241)."""
    plain = [script_marks.plain(line) for line in lines]
    full = board_script.complete(plain, board_script.rows(source, "id", True), "id", video_maker.LIMIT - _said(lines))
    back = dict(zip(plain, lines, strict=True))
    return [back.get(t, t) for t in full]


def ready(db: Session, user: User, key: str) -> ReadyScript | None:
    """Naskah siap pakai dari buku (docs/144). Pola yang sudah punya video dibiarkan, jadi tidak ditawari lagi."""
    s = None if grammar_book.has_video(db, key) else grammar_book.script_of(db, key)
    if s is None:
        return None
    if x := _book_draft(db, key):  # yang sudah dibuka tampil seperti yang tersimpan
        lines = [p.get("rich") or p["text"] for p in x.script]
        return ReadyScript(style=s.style, text="\n".join(lines), seconds=round(_said(lines), 1), draft_id=x.id, added=0)
    source = build_source(db, user, key, None, allow_empty=True)
    lines = _whole(s.lines, source)
    left = [r["text"] for r in board_script.unsaid(board_script.rows(source, "id", True), " ".join(map(script_marks.plain, lines)))]
    return ReadyScript(style=s.style, text="\n".join(lines), seconds=round(_said(lines), 1), draft_id=None, added=len(lines) - len(s.lines), left=left)


def _from_book(db: Session, user: User, key: str) -> ExplainerVideo:
    """Naskah buku menjadi satu lembar, jadi salam pembukanya tidak ditambah salam tetap lagi. Naskah lain untuk pola ini tidak disentuh."""
    if x := _book_draft(db, key):
        return x
    s = None if grammar_book.has_video(db, key) else grammar_book.script_of(db, key)
    if s is None:
        raise _err(404, "no_book_script", "Buku kurikulum belum punya naskah untuk pola ini, atau videonya sudah ada")
    blank = {"kind": "points", "ref": None, "focus_option": None, "order": []}
    source = build_source(db, user, key, None, allow_empty=True)
    x = ExplainerVideo(target_key=key, title=source["title"], lang="id", status="draft", source=source, source_hash=_hash(source), filename="", size_bytes=0, mime_type="",
                       storage_backend="", script=[_part({**blank, "rich": line}, script_marks.plain(line)) for line in _whole(s.lines, source)], scenes=[], captions=[], heard=[],
                       gen={"state": "idle", "written": True, "sheet": True, "book": True}, created_by=user.id)
    db.add(x)
    db.flush()
    return x


def draft(db: Session, user: User, key: str, lang: str, material: MaterialIn | None, book: bool = False) -> ExplainerVideo:
    """Naskah per bagian yang siap diedit. Diisi dari naskah pembahasan, atau kerangka dari materi bila belum ada."""
    if book:
        return _from_book(db, user, key)
    if x := _draft(db, key, lang):
        return x
    source = build_source(db, user, key, material, allow_empty=True)
    if scripts := _scripts(db, key):
        script = _parts(framed(scripts[0].scenes), lang)
    else:
        first = {"ja": f"今日のテーマは「{source['heading']}」です。", "id": f"Hari ini kita belajar 「{source['heading']}」.", "en": f"Today we study 「{source['heading']}」."}[lang]
        rows = [("intro", None, first), ("pattern", None, _meaning(source, lang))]
        # Teks bacaan atau dialog dibacakan per beberapa kalimat, terjemahan dan penjelasannya ditulis guru
        said = video_board.sentences(source["text"])[:24] if source["text"] else []
        rows += [("points", None, "".join(said[i:i + 3])) for i in range(0, len(said), 3)]
        rows += [("example", n, _example(e, lang)) for n, e in enumerate(source["examples"][:3], 1)] + [("summary", None, "")]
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
    if video_maker.repaired(x):
        raise _err(409, "repair_only", "Perbaikan gestur memakai suara dan papan video aslinya.")
    # Satu lembar dibacakan persis seperti yang ditulis, jadi tidak ada bagian yang diganti salam tetap
    x.script = [_part({**p.model_dump(), **({"kind": "points", "ref": None, "focus_option": None, "order": []} if body.sheet else {})}, p.text) for p in body.parts]
    x.gen = {**(x.gen or {"state": "idle"}), "written": True, "sheet": body.sheet, **({} if body.says is None else {"says": [{"word": _clean(s.word), "say": _clean(s.say)} for s in body.says]})}
    audit.record(db, "explainer_video.script", user.id, "explainer_video", str(x.id))
    return x


# ------------------------------------------------------------------ unggah dan proses

def _create(db: Session, user: User, key: str, lang: str, material: MaterialIn | None, filename: str, *, assistant: bool, **file) -> ExplainerVideo:
    source = build_source(db, user, key, material, allow_empty=True)
    x = _draft(db, key, lang)  # naskah yang sudah ditulis menjadi milik video ini
    if x is None:
        x = ExplainerVideo(target_key=key, lang=lang, script=[], scenes=[], captions=[], heard=[], created_by=user.id)
        db.add(x)
    for k in video_maker.files(x):  # suara untuk pembuatan otomatis tidak dipakai: videonya diunggah sendiri
        _remove(get_settings().resolved_storage_backend, k)
    x.gen = None
    x.board_ai = None
    if assistant:
        board_assistant.request(x, user)
    for k, v in {"title": source["title"], "status": "processing", "source": source, "source_hash": _hash(source), "filename": filename[:255], **file}.items():
        setattr(x, k, v)
    db.flush()
    audit.record(db, "explainer_video.upload", user.id, "explainer_video", str(x.id), meta={"key": key, "lang": lang})
    return x


def register(db: Session, user: User, key: str, lang: str, material: MaterialIn | None, pathname: str, filename: str, assistant: bool = False) -> ExplainerVideo:
    if media_service.classify(filename)[0] != MediaKind.VIDEO:
        raise _err(415, "unsupported_media", "Unggah file video: mp4, mov, atau webm")
    if db.scalar(select(ExplainerVideo.id).where(ExplainerVideo.original_key == pathname)) is not None:
        raise _err(409, "already_registered", "File ini sudah terdaftar")
    backend, _, mime, size = media_service.verified_upload(db, user, pathname, filename)
    return _create(db, user, key, lang, material, filename, assistant=assistant, storage_backend=backend, original_key=pathname, mime_type=mime, size_bytes=size)


def register_local(db: Session, user: User, key: str, lang: str, material: MaterialIn | None, filename: str, data: bytes, assistant: bool = False) -> ExplainerVideo:
    """Hanya development (storage lokal)."""
    kind, mime = media_service.classify(filename)
    if kind != MediaKind.VIDEO or not media_service.sniff_ok(data, mime):
        raise _err(415, "unsupported_media", "Unggah file video: mp4, mov, atau webm")
    stored = get_storage("local").put(user.id, safe_name(filename), data, prefix=media_prefix(user.id))
    return _create(db, user, key, lang, material, filename, assistant=assistant, storage_backend="local", original_key=stored, mime_type=mime, size_bytes=len(data))


def dispatch(db: Session, x: ExplainerVideo, low: bool = False) -> None:
    """Kirim ke AI Worker. Gagal terkirim bukan kegagalan video: dicoba lagi saat admin melihat statusnya."""
    s = get_settings()
    if not s.remote_worker_enabled or not (x.status == "processing" or x.redo_at) or (video_maker.active(x) and video_maker.state(x) != "base"):
        return
    x.run += 1
    x.attempts += 1
    x.progress = 0
    x.seen_at = _now()
    db.commit()  # worker bisa langsung menghubungi balik sebelum balasan HTTP diterima
    ok = False
    try:
        r = httpx.post(f"{s.ai_worker_url.rstrip('/')}/v1/explainer-videos", json={"job_id": str(x.id), "run": x.run, "low": low},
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
    if video_maker.active(x) and video_maker.state(x) != "base":
        return video_maker.ensure(x)
    if x.seen_at and x.seen_at > _now() - (STALE if x.progress else WAITING):
        return
    if x.attempts >= MAX_ATTEMPTS:
        fail(x, "Pemrosesan berhenti berulang kali. Coba proses ulang.")
        db.commit()
        return
    dispatch(db, x)


def _orphan(x: ExplainerVideo, parent: ExplainerVideo | None) -> bool:
    """Rekaman aslinya sudah dihapus, jadi satu-satunya gambar yang tersisa adalah hasil yang sekarang (docs/87)."""
    return (parent is None or not parent.video_key) if x.fixes else not x.original_key


def refresh_old(db: Session, limit: int = 3) -> None:
    """Video yang diproses dengan cara lama dirapikan ulang dari berkas aslinya, tanpa unggah ulang (docs/73).

    Video yang papannya memang belum cocok dengan ucapan diproses ulang seluruhnya, karena pengenal suaranya juga baru.
    Selain itu hanya gambarnya yang diganti: teks yang sudah ditinjau dan status tayangnya tidak berubah."""
    if not get_settings().remote_worker_enabled:
        return
    V = ExplainerVideo
    busy = db.scalar(select(V.id).where(V.redo_at > _now() - WAITING).limit(1))
    if busy:
        return  # satu per satu, supaya antrean worker tidak penuh
    old = db.scalars(select(V).where(V.look < LOOK, V.redo < MAX_REDO, V.status.in_(("review", "approved", "rejected")), V.video_key.is_not(None),
                                     V.storage_backend == "s3").order_by(V.redo, V.fixes != [], V.created_at.desc()).with_for_update(skip_locked=True)).all()
    for x in old:
        if limit <= 0:
            break
        parent = db.get(V, x.parent_id) if x.fixes and x.parent_id else None
        if parent and parent.look < LOOK:
            continue  # versi perbaikan dibuat dari video asalnya, jadi menunggu asalnya selesai
        if _orphan(x, parent) and not x.keyed:
            continue
        x.redo += 1
        limit -= 1
        if x.status == "review" and not x.fixes and x.original_key and any(m.score is not None and m.score < MIN_MATCH and not s.get("checked")
                                                        for m, s in zip(compare(x), x.scenes, strict=True)):
            x.status, x.error, x.progress, x.attempts = "processing", None, 0, 0
        else:
            x.redo_at = _now()
        dispatch(db, x, low=True)  # unggahan baru selalu didahulukan
        if x.redo_at and x.seen_at and x.seen_at < _now() - WAITING + RETRY + timedelta(seconds=30):  # worker belum bisa dihubungi
            x.redo_at, x.redo = x.seen_at, x.redo - 1
        db.commit()
    db.commit()


def retry(db: Session, user: User, vid: uuid.UUID) -> ExplainerVideo:
    x = get(db, vid)
    x.redo_at = None
    if x.status not in ("failed", "review", "rejected"):
        raise _err(409, "not_retryable", "Video ini tidak bisa diproses ulang sekarang")
    video_maker.resume(x)
    if x.fixes:
        _copy_text(db, x)  # waktu kalimat dihitung lagi dari video asalnya
    x.status, x.error, x.progress = "processing", None, 0
    x.attempts = 0  # nomor run tetap naik supaya worker tidak menganggapnya kiriman ganda
    audit.record(db, "explainer_video.retry", user.id, "explainer_video", str(x.id))
    return x


# ------------------------------------------------------------------ perbaikan kalimat tanpa render ulang (docs/70)

def _copy_text(db: Session, x: ExplainerVideo) -> ExplainerVideo:
    p = db.get(ExplainerVideo, x.parent_id) if x.parent_id else None
    if p is None or not p.video_key:
        raise _err(409, "parent_missing", "Video asalnya sudah dihapus, jadi perbaikan ini tidak bisa diproses ulang")
    x.scenes, x.captions = p.scenes, p.captions
    return p


def fix(db: Session, user: User, vid: uuid.UUID, body: FixIn) -> ExplainerVideo:
    """Buat versi baru dari video ini dengan kalimat yang diganti suaranya atau dipotong. Video lama tidak disentuh dan tetap
    tayang sampai versi baru disetujui, jadi perbaikan selalu bisa dibatalkan dengan menghapus versi barunya."""
    p = get(db, vid)
    if p.status not in ("review", "approved", "rejected") or not p.video_key:
        raise _err(409, "not_editable", "Video ini belum siap diperbaiki")
    fixes = sorted((f.model_dump() for f in body.fixes), key=lambda f: f["line"])
    if len({f["line"] for f in fixes}) != len(fixes) or fixes[-1]["line"] >= len(p.captions):
        raise _err(422, "invalid_line", "Kalimat yang dipilih tidak ada di video ini. Muat ulang lalu coba lagi.")
    for f in fixes:
        f["text"], f["speak"] = _clean(f["text"]), _clean(f["speak"])
        n = f["line"] + 1
        if f["end"] <= f["start"]:
            raise _err(422, "invalid_time", f"Kalimat {n}: waktu selesai harus setelah waktu mulai")
        if f["action"] == "voice" and not f["text"]:
            raise _err(422, "text_required", f"Kalimat {n}: tulis kalimat yang benar")
        if f["action"] == "cut" and p.scenes[video_board.part_of(p.scenes, p.captions[f["line"]])]["kind"] in FIXED:
            raise _err(409, "fixed_scene", "Salam pembuka dan penutup tidak bisa dipotong. Ganti suaranya bila salah ucap.")
    if any(f["action"] == "voice" for f in fixes) and p.lang not in speech.languages():
        raise _err(503, "tts_unavailable", "Suara server untuk bahasa ini sedang tidak aktif. Coba lagi beberapa menit lagi.")
    x = ExplainerVideo(parent_id=p.id, fixes=fixes, status="processing", seen_at=_now(), created_by=user.id, points=p.points if p.points in ("done", "admin") else None,
                       **{k: getattr(p, k) for k in ("target_key", "title", "lang", "source", "source_hash", "filename", "size_bytes", "mime_type",
                                                     "storage_backend", "width", "height", "keyed", "gen", "script", "scenes", "captions", "heard", "duration")})
    db.add(x)
    db.flush()
    audit.record(db, "explainer_video.fix", user.id, "explainer_video", str(x.id), meta={"from": str(p.id), "lines": len(fixes)})
    return x


def fix_closing(db: Session, user: User, vid: uuid.UUID) -> ExplainerVideo:
    """Ucapan penutup yang terulang atau tersendat diganti suara MANABI dengan kalimat penutup resmi yang sama."""
    x = get(db, vid)
    mine = [i for i, c in enumerate(x.captions) if not c.get("note") and x.scenes and x.scenes[video_board.part_of(x.scenes, c)]["kind"] == "closing"]
    if not mine or not x.duration:
        raise _err(409, "no_closing", "Bagian penutup belum ada di urutan papan. Pilih jenis papan Salam penutup dulu, lalu simpan.")
    said = "".join(video_board.norm(x.captions[i]["text"]) for i in mine)
    # Hanya kalimat penutup yang memang diucapkan, supaya gerak mulutnya tidak diperlambat terlalu jauh
    lines = [t for t in video_board.sentences(CLOSING["ja"]) if video_board.same(video_board.norm(t), said) >= 0.5] or video_board.sentences(CLOSING["ja"])[1:3]
    lines = lines[:len(mine) - 1] + ["".join(lines[len(mine) - 1:])] if len(lines) > len(mine) else lines
    starts = [x.captions[i]["start"] for i in mine]
    fixes = []
    for n, i in enumerate(mine):
        end = starts[n + 1] if n + 1 < len(mine) else x.duration
        if n < len(lines):
            fixes.append({"line": i, "action": "voice", "text": lines[n], "speak": "", "start": starts[n], "end": end, "exact": False})
        else:  # sisa pengulangan ikut diganti bersama kalimat terakhir
            fixes[-1]["end"] = end
    keep = {f["line"] for f in fixes}
    out = fix(db, user, vid, FixIn(fixes=fixes))
    out.fixes = [*out.fixes, *({"line": i, "action": "drop", "text": "", "speak": "", "start": 0, "end": 0, "exact": True} for i in mine if i not in keep)]
    return out


def _broken_closing(x: ExplainerVideo) -> bool:
    return not x.fixes and not video_maker.repaired(x) and any(video_board.repeated(h["text"], CLOSING["ja"]) for h in x.heard
                               if x.scenes and x.scenes[video_board.part_of(x.scenes, h)]["kind"] == "closing")


def closing_later(vid: uuid.UUID) -> None:
    """Latar belakang: penutup yang terdengar terulang langsung dibuatkan versi perbaikannya (user 2026-12-23). Admin tetap
    memilih dan menyetujui sendiri, video aslinya tidak berubah."""
    from app.db.session import SessionLocal
    with SessionLocal() as db:
        x = get(db, vid)
        user = db.get(User, x.created_by) if x.created_by else None
        if board_material.reading(x):
            return  # versi perbaikan menunggu papan dari berkas materi
        if user is None or x.status != "review" or not _broken_closing(x) or db.scalar(select(ExplainerVideo.id).where(ExplainerVideo.parent_id == vid).limit(1)):
            return
        try:
            new = fix_closing(db, user, vid).id
            db.commit()
        except HTTPException as e:
            db.rollback()
            log.warning("Penutup video %s belum bisa diperbaiki otomatis: %s", vid, e.detail)
            return
    send_fix(new)


def voice_lang(text: str, lang: str) -> str:
    """Bahasa suara pengganti menurut tulisannya: kalimat Indonesia di video Jepang tidak dibacakan mesin Jepang."""
    ja = len(re.findall(r"[ぁ-ゖァ-ヺ一-鿿々]", text))
    latin = len(re.findall(r"[A-Za-zÀ-ÿ]", text))
    if ja and ja * 2 >= latin:
        return "ja"
    return lang if lang != "ja" or not latin else "id"


def spoken(f: dict) -> str:
    return f["speak"] or f["text"]


def send_fix(vid: uuid.UUID) -> None:
    """Latar belakang: buat dulu suara penggantinya, lalu serahkan ke AI Worker."""
    from app.db.session import SessionLocal
    with SessionLocal() as db:
        x = get(db, vid)
        todo, lang, by = [spoken(f) for f in x.fixes if f["action"] == "voice"], x.lang, {}
        db.commit()  # sintesis bisa lama, transaksi jangan ditahan
        try:
            for text in todo:
                by[text] = speech.narrate(text, voice_lang(text, lang), retries=3)[1]
        except (tts.TTSUnavailable, ValueError) as e:
            fail(x, f"Suara pengganti gagal dibuat: {e}")
            db.commit()
            return
        # Suara yang benar-benar dipakai dicatat, supaya percobaan ulang mengambil berkas yang sama
        x.fixes = [{**f, "by": by[spoken(f)]} if f["action"] == "voice" and by[spoken(f)] != "male" else f for f in x.fixes]
        dispatch(db, x)


def fix_jobs(x: ExplainerVideo) -> list[dict]:
    """Perbaikan beserta alamat suaranya untuk worker."""
    out = []
    for f in x.fixes:
        if f["action"] == "drop":
            continue
        j = {k: f[k] for k in ("line", "action", "start", "end", "exact")}
        if f["action"] == "voice":
            by = f.get("by", "male")
            speech.render(spoken(f), voice_lang(spoken(f), x.lang), by)  # sudah tersimpan, kecuali penyimpanannya dibersihkan
            j["url"] = get_storage(x.storage_backend).presign_get(speech.key_of(spoken(f), voice_lang(spoken(f), x.lang), by), mime="audio/mpeg")
        out.append(j)
    return out


def running(db: Session, vid: uuid.UUID, run: int) -> ExplainerVideo:
    """Baris untuk callback worker. Percobaan lama ditolak 409 supaya hasilnya tidak menimpa yang baru."""
    x = db.scalar(select(ExplainerVideo).where(ExplainerVideo.id == vid).with_for_update())
    if x is None or not (x.status == "processing" or x.redo_at) or x.run != run:
        raise _err(409, "stale_run", "Percobaan ini sudah tidak berlaku")
    x.seen_at = _now()
    return x


def spelling(x: ExplainerVideo, lang: str | None = None) -> str:
    """Contoh ejaan dari materi untuk pengenal suara, supaya istilah dan kanjinya ditulis benar."""
    s = x.source
    ex = " ".join(e["ja"] for e in s["examples"][:2])
    lang = lang or x.lang
    if lang == "ja":
        head = f"皆さん、こんにちは。マナビ先生です。今日のテーマは「{s['heading']}」です。意味と接続、例文を説明します。"
    elif lang == "id":
        head = f"Halo semuanya, saya Manabi Sensei. Hari ini kita belajar {s['heading']}. Contoh:"
    else:
        head = f"Hello everyone, I am Manabi Sensei. Today we study {s['heading']}. Example:"
    return f"{head} {ex}"[:220]


def _terms(x: ExplainerVideo) -> list[str]:
    """Ejaan pola pelajaran, supaya potongan pola di tengah kalimat Indonesia ditulis benar."""
    return [t for t in re.split(r"[\s・/／、（）()～〜]+", x.source["heading"]) if len(t) >= 3 and video_board.japanese(t)]


def result_key(x: ExplainerVideo) -> str:
    return f"explainer-videos/{x.id}/{x.run}.mp4"


def job(db: Session, vid: uuid.UUID, run: int) -> dict:
    x = running(db, vid, run)
    x.progress = max(1, x.progress)  # 0 berarti masih menunggu giliran
    if video_maker.active(x):
        return video_maker.base_job(db, x)
    st = get_storage(x.storage_backend)
    if x.storage_backend != "s3":
        raise _err(503, "storage_unavailable", "Worker hanya memproses video di object storage")
    parent = db.get(ExplainerVideo, x.parent_id) if x.fixes and x.parent_id else None
    alone = bool(x.redo_at and x.video_key and x.keyed and _orphan(x, parent))
    if alone:  # suara dan teksnya sudah hasil perbaikan, hanya latarnya yang dihapus lagi
        key, mime = x.video_key, "video/mp4"
    else:
        key, mime = (_copy_text(db, x).video_key, "video/mp4") if x.fixes else (x.original_key, x.mime_type)
    try:
        return {"url": st.presign_get(key, mime=mime), "fixes": [] if alone else fix_jobs(x), "stacked": alone, "lang": x.lang, "max_seconds": MAX_SECONDS, "prompt": spelling(x),
                "prompts": {z: spelling(x, z) for z in ("ja", "en" if x.lang == "en" else "id")}, "terms": _terms(x), "picture_only": x.redo_at is not None or video_maker.repaired(x),
                "upload": st.presign_upload(result_key(x), "video/mp4", media_service.VIDEO_MAX_MB * 1024 * 1024, ttl=3 * 3600)}
    except tts.TTSUnavailable as e:
        raise _err(503, "tts_unavailable", str(e)) from e
    except StorageError as e:
        raise _err(503, "storage_unavailable", "Object storage tidak tersedia") from e


def finish(db: Session, x: ExplainerVideo, body: DoneIn) -> None:
    key = result_key(x)
    try:
        size, _ = get_storage(x.storage_backend or None).head(key)
    except StorageError as e:
        raise _err(503, "result_missing", "Hasil video belum tersimpan") from e
    if size <= 0:
        raise _err(503, "result_missing", "Hasil video kosong")
    if video_maker.active(x):
        return video_maker.base_done(x, key)
    old = x.video_key
    if not (x.redo_at and x.original_key and not x.fixes):  # berkas yang dibaca berubah, jadi gesturnya dibaca lagi
        x.gestures = None
    parent = db.get(ExplainerVideo, x.parent_id) if x.fixes and x.parent_id else None
    if x.redo_at and _orphan(x, parent) and (body.look < LOOK or not body.keyed):
        # Satu-satunya berkas yang tersisa hanya boleh diganti hasil yang benar-benar bersih dari worker versi ini
        x.redo_at, x.progress, x.look = None, 100, body.look
        return _remove(x.storage_backend, key)
    x.look = min(body.look, parent.look) if parent else body.look
    if x.redo_at:  # hanya gambarnya
        x.redo_at, x.video_key, x.duration, x.progress = None, key, body.duration, 100
        if x.look >= LOOK:
            x.redo = 0  # batas percobaan berlaku per versi, supaya perbaikan berikutnya tetap sampai ke video ini
        if parent:
            x.width, x.height, x.keyed = parent.width, parent.height, parent.keyed
        elif body.width:
            x.width, x.height, x.keyed = body.width, body.height, bool(body.keyed)
        if old and old != key:
            _remove(x.storage_backend, old)
        return
    if video_maker.repaired(x):  # suaranya sama dengan video asal, jadi papan dan waktunya tidak disusun ulang
        x.video_key, x.width, x.height, x.duration, x.keyed = key, body.width, body.height, body.duration, bool(body.keyed)
        x.status, x.progress, x.error = "review", 100, None
        if old and old != key:
            _remove(x.storage_backend, old)
        return
    segments = [s.model_dump() for s in body.segments if s.text.strip()]
    if x.fixes:
        x.video_key, x.duration = key, body.duration
        scenes, captions = video_board.retime(x.scenes, x.captions, x.fixes, [p.model_dump() for p in body.timeline])
        x.scenes, x.captions, x.heard = scenes, _captions(captions, x), segments
        x.status, x.progress, x.error = "review", 100, None
        if old and old != key:
            _remove(x.storage_backend, old)
        return
    x.video_key, x.width, x.height, x.duration, x.keyed = key, body.width, body.height, body.duration, bool(body.keyed)
    if x.script and not any("ようこそ" in s["text"] for s in segments):  # rekaman dengan salam lama tetap memakai teks lamanya
        x.script = _greeted(x.script)
    scenes, captions, used = video_board.build(x.source, segments, scripts_for(db, x), x.lang, spoken_script.made(x))
    x.script = used or x.script
    x.scenes, x.captions, x.heard = scenes, _captions(captions, x), segments
    x.status, x.progress, x.error = "review", 100, None
    spoken_script.fresh(x)
    x.points = None  # settle() memilih poinnya setelah materi dibaca
    board_material.apply(db, x, fresh=True)
    board_assistant.again(x)
    if video_maker.state(x) == "done" and not x.board_ai and not x.board_material and (board := board_script.lay(x.source, x.lang, x.captions)):
        # Dibuat dari naskah MANABI: papannya baris materi yang memang diucapkan, tanpa ditulis ulang AI (docs/217)
        board = board_assistant._quiz(board, x.source["heading"])
        spoken = [{k: v for k, v in c.items() if k not in ("role", "n")} for c in x.captions if not c.get("note")]
        x.captions, x.points = _captions(spoken + board + board_assistant._sketch("", x.source["heading"], board), x), "done"
        x.source = {**x.source, "board_format": board_assistant.FORMAT}
    if old and old != key:
        _remove(x.storage_backend, old)


def fill_material(db: Session, x: ExplainerVideo) -> bool:
    """Materi pola yang masih kosong diisi AI dari ucapan video ini. Papan tetap memakai ucapan aslinya."""
    g = lesson_pattern.draft_of(db, x.target_key)
    user = db.get(User, x.created_by) if x.created_by else None
    if g is None or user is None or g.meaning_id or not x.captions:
        return False
    lesson_pattern.fill(db, user, g, "\n".join(c["text"] for c in x.captions if not c.get("note")), board_material.text_of(x))
    db.flush()
    x.source = {**x.source, **build_source(db, user, x.target_key, allow_empty=True)}
    x.source_hash = _hash(x.source)
    x.captions = _captions(x.captions, x)
    return True


def fill_later(vid: uuid.UUID) -> None:
    """Latar belakang setelah video selesai diproses. Gagal di sini tidak menggagalkan video."""
    from app.db.session import SessionLocal
    with SessionLocal() as db:
        try:
            fill_material(db, get(db, vid))
            db.commit()
        except Exception as e:  # AI mati, kuota habis, atau jawabannya tidak bisa dibaca: admin bisa mengulang dari tinjauan
            db.rollback()
            log.warning("Materi dari video %s belum terisi: %s", vid, type(e).__name__)


def fail(x: ExplainerVideo, message: str) -> None:
    if x.redo_at:  # video lamanya masih utuh dan tetap dipakai
        log.warning("Latar video %s belum bisa dirapikan ulang: %s", x.id, message)
        x.redo_at = None
        return
    if video_maker.active(x):  # belum ada yang dikirim ke HeyGen
        return video_maker.back(x, message.strip() or "Video dasar gagal disiapkan")
    x.status, x.error = "failed", message.strip()[:500] or "Video gagal diproses"


def _board_tok(text: str, role: str | None) -> list[dict]:
    """Di rumus, 形 sesudah nama bentuknya dibaca けい (ない形), bukan かたち."""
    toks = _tok(text)
    return [{**t, "r": "けい"} if role == "form" and t["s"] == "形" and i and re.search(r"[ぁ-ん]$", toks[i - 1]["s"]) else t for i, t in enumerate(toks)]


def _look(look: dict, text: str) -> dict:
    """Warna sebagian huruf tidak boleh melewati tulisannya."""
    marks = [{**m, "end": min(m["end"], len(text))} for m in look.get("marks") or [] if m["start"] < min(m["end"], len(text))]
    return {**look, "marks": marks}


def _captions(items: list[dict], x: ExplainerVideo) -> list[dict]:
    """Kalimat yang diucapkan sekaligus ditulis di papan. big = contoh kalimat dari materi, ditulis besar."""
    return tidy(items, [video_board.norm(e) for e in [*(e["ja"] for e in x.source["examples"]), *x.source.get("board_examples", [])]])


def tidy(items: list[dict], examples: list[str]) -> list[dict]:
    """Tulisan papan yang siap disimpan: dirapikan, diberi furigana, dan yang kosong dibuang."""
    out = []
    for c in sorted(items, key=lambda c: (c["start"], bool(c.get("note")))):
        if art := c.get("role") == "art" and c.get("art"):  # simbol, sketsa, atau tempat judul: tanpa tulisan
            out.append({"start": round(c["start"], 2), "end": round(max(c["start"], c["end"]), 2), "text": "", "tokens": [], "note": True, "role": "art", "n": None, "big": False, "look": c.get("look"), "art": art})
        elif text := _clean(c["text"]):
            out.append({"start": round(c["start"], 2), "end": round(max(c["start"], c["end"]), 2), "text": text,
                        "tokens": _board_tok(text, c.get("role")) if video_board.japanese(text) else [],
                        **({"note": True} if c.get("note") else {}),
                        **({"role": c["role"], "n": c.get("n")} if c.get("role") else {}),
                        **({"ai": c["ai"]} if c.get("note") and c.get("ai") else {}),
                        **({"look": _look(c["look"], text)} if c.get("look") else {}),
                        "big": not c.get("note") and video_board.japanese(text) and any(video_board.same(e, video_board.norm(text)) >= 0.75 for e in examples)})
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
    if all(c.get("note") for c in x.captions):
        add("error", None, "Teks ucapan kosong, jadi papan tidak bisa menampilkan penjelasan yang diucapkan avatar")
        return out
    # Kalimat dari naskah asli sudah pasti benar: hasil dengar yang berbeda berarti mesinnya yang salah dengar (docs/104)
    known = {video_board.norm(t) for t in x.spoken["lines"]} if spoken_script.sure(x) else set()
    unsure = {video_board.part_of(x.scenes, c) for c in x.captions if not c.get("note") and video_board.norm(c["text"]) not in known}
    for n, (sc, m) in enumerate(zip(x.scenes, match, strict=True), 1):
        if n - 1 in unsure and m.score is not None and m.score < MIN_MATCH and not sc.get("checked"):
            add("error", n, f"Teks papan baru {m.score}% cocok dengan ucapan avatar. Pakai ucapan video, perbaiki teksnya, atau centang sudah didengarkan bila memang sama.")
    said = "".join(video_board.norm(c["text"], x.lang) for c in x.captions)
    for p in [] if x.fixes else x.script:  # versi perbaikan memang sengaja berbeda dari naskah awal
        if p["kind"] in ("opening", "closing"):
            continue
        for line in video_board.sentences(p["text"]):
            if video_board.same(video_board.norm(line, x.lang), said) < 0.6:
                add("warn", None, f"Kalimat naskah ini tidak terdengar di video, jadi tidak ditulis di papan: {line}")
    if _broken_closing(x):
        add("warn", None, "Salam penutup terdengar terulang atau tersendat. Versi perbaikannya dibuat otomatis dan muncul di daftar video, atau tekan Perbaiki salam penutup.")
    if board_material.reading(x):
        add("warn", None, "Berkas materi masih dibaca. Papan disusun ulang setelah selesai.")
    if board_assistant.waiting(x):
        add("warn", None, "AI masih menulis papan video ini. Tunggu sampai selesai sebelum menyetujui.")
    if any(c.get("ai") for c in x.captions):
        added = sum(c.get("ai") == "added" for c in x.captions)
        add("warn", None, "Papan ini ditulis AI. Periksa isinya sebelum disetujui." + (f" {added} baris tidak dibahas di video dan ditambahkan AI." if added else ""))
    if s.get("ai_written") and not x.board_material:
        add("warn", None, AI_WRITTEN)
    add("warn", None, "Putar videonya sampai selesai sebelum menyetujui.")
    if not x.keyed:
        add("warn", None, "Latar video tidak polos, jadi tampil dalam bingkai. Untuk figur yang menyatu dengan papan, buat ulang dengan latar putih polos.")
    return out


def ahead(db: Session, x: ExplainerVideo) -> int | None:
    """Berapa video di depan video yang masih menunggu giliran. None = sudah dikerjakan atau tidak sedang diproses."""
    if x.status != "processing" or x.progress:
        return None
    V = ExplainerVideo
    working = or_(V.status == "processing", V.redo_at.is_not(None)) & V.progress.between(1, 99)
    earlier = (V.status == "processing") & (V.progress == 0) & (V.seen_at < (x.seen_at or _now()))
    return db.scalar(select(func.count()).select_from(V).where(V.id != x.id, V.seen_at > _now() - WAITING, or_(working, earlier))) or 0


def admin_out(db: Session, user: User, x: ExplainerVideo) -> VideoAdminOut:
    ready = x.status in ("review", "approved", "rejected")
    match = compare(x) if ready else []
    g = lesson_pattern.draft_of(db, x.target_key)
    tip = pattern_tips.live(db, [x.target_key]).get(x.target_key)
    issues = check(x, match) if ready else []
    if ready and pattern_tips.missing(db, x.target_key):
        issues.append(Issue(level="warn", message=NO_KOTSU))
    return VideoAdminOut(board=board_material.out(x), assistant=board_assistant.out(x), spoken=spoken_script.out(x), maker=video_maker.out(x), gestures=gestures.out(x), material=None if g is None else "auto" if g.meaning_id else "empty", material_program="jft" if g is not None and g.in_jft else "jlpt",
                         **_out(x, tip).model_dump(), status=x.status, filename=x.filename, size_bytes=x.size_bytes, progress=x.progress, ahead=ahead(db, x), error=x.error,
                         issues=issues, script=_greeted(x.script) if x.status == "draft" else x.script, heard=x.heard, match=match,
                         stale=ready and _stale(db, user, x), refreshing=x.redo_at is not None, download=video_download.source(x) is not None, download_board=video_download.has_board(x), version=x.run, parent_id=x.parent_id, fixes=x.fixes, created_at=x.created_at)


def list_admin(db: Session, key: str | None) -> list[VideoItem]:
    stmt = select(ExplainerVideo).where(ExplainerVideo.status != "archived").order_by(ExplainerVideo.created_at.desc()).limit(500)
    rows = list(db.scalars(stmt.where(ExplainerVideo.target_key == key) if key else stmt))
    for x in rows:
        ensure(db, x)
        board_material.ensure(db, x)
    refresh_old(db)
    return [VideoItem(id=x.id, key=x.target_key, kind=x.source.get("kind") or "", title=x.title, level=x.source.get("level"), lang=x.lang, status=x.status, progress=x.progress, maker=video_maker.state(x) if video_maker.active(x) else None, fixed=len(x.fixes), repair=video_maker.repaired(x), spoken="fix" if (x.spoken or {}).get("proposal") else "exact" if spoken_script.sure(x) else None, created_at=x.created_at) for x in rows]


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
    old_layout = layout(x)
    x.scenes = [s.model_dump() for s in body.scenes]
    x.captions = _captions([c.model_dump() for c in body.captions], x)
    x.points = "admin"
    if old_layout == 2 or not _placed(x):
        x.source = {**x.source, "board_layout": 2}
    if x.board_material and x.board_material["proposal"]:
        x.board_material = {**x.board_material, "proposal": None}
    if x.board_ai and (x.board_ai["proposal"] or x.board_ai["status"] == "failed"):
        x.board_ai = {**x.board_ai, "proposal": None, "status": "ready"} if x.board_ai["proposal"] else None
    if x.board_ai and x.board_ai.get("auto"):  # sejak disimpan, papannya milik admin
        x.board_ai = {**x.board_ai, "auto": False} if any(c.get("ai") for c in x.captions) else None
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
    if g := lesson_pattern.draft_of(db, x.target_key):  # polanya ikut terlihat siswa bersama videonya
        g.verification_status = VerificationStatus.VERIFIED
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
        for f in (k, video_download.plain_key(k)) if k.startswith("explainer-videos/") and k.endswith(".mp4") else (k,):
            try:
                get_storage(backend).delete(f)
            except StorageError as e:
                log.warning("Berkas video tidak terhapus: %s", e)


def delete(db: Session, user: User, vid: uuid.UUID) -> tuple[str, *tuple[str | None, ...]]:
    x = get(db, vid)
    if db.scalar(select(ExplainerVideo.id).where(ExplainerVideo.parent_id == vid, ExplainerVideo.status == "processing").limit(1)):
        raise _err(409, "in_use", "Versi perbaikan dari video ini sedang diproses. Tunggu sampai selesai.")
    if db.scalar(select(ExplainerVideo.id).where(ExplainerVideo.status == "processing", ExplainerVideo.gen["state"].astext == "base",
                                                 ExplainerVideo.gen["base"]["id"].astext == str(vid)).limit(1)):
        raise _err(409, "in_use", "Gerakan dari video ini sedang dipakai untuk membuat video baru. Tunggu sebentar.")
    if video_maker.active(x) and video_maker.state(x) != "base":
        raise _err(409, "in_use", "Video ini sedang dibuat di HeyGen. Tunggu sampai selesai supaya biayanya tidak terbuang.")
    files = (x.storage_backend or get_settings().resolved_storage_backend, x.original_key, x.video_key, *video_download.films(x), *board_material.files(x), *video_maker.files(x))
    audit.record(db, "explainer_video.delete", user.id, "explainer_video", str(x.id), meta={"key": x.target_key})
    db.delete(x)
    return files


# ------------------------------------------------------------------ siswa

def _placed(x: ExplainerVideo) -> bool:
    return any((c.get("look") or {}).get("x") is not None for c in x.captions)


def layout(x: ExplainerVideo) -> int:
    """Susunan papan. 1 = papan yang sudah digeser admin sebelum format baru (docs/100), supaya letaknya tidak berubah."""
    return 1 if _placed(x) and x.source.get("board_layout") != 2 else 2


def _out(x: ExplainerVideo, tip: dict | None) -> VideoOut:
    return VideoOut(id=x.id, key=x.target_key, title=x.title, lang=x.lang, source={**_tipped(x.source, tip), "board_layout": layout(x)}, scenes=x.scenes, captions=board_points.shown(x),
                    width=x.width, height=x.height, duration=x.duration, keyed=x.keyed, framing=x.framing if x.framing in ("full", "bust") else None, voice=video_maker.voice_credit(x))


def published(db: Session, keys: list[str]) -> list[VideoOut]:
    rows = db.scalars(select(ExplainerVideo).where(ExplainerVideo.target_key.in_(keys), ExplainerVideo.status == "approved"))
    tips = pattern_tips.live(db, keys)
    def link(x: ExplainerVideo) -> str | None:
        try:
            return url(x)
        except HTTPException:
            return None  # papannya tetap tampil, pemutar meminta tautannya sendiri

    return [_out(x, tips.get(x.target_key)).model_copy(update={"url": link(x)}) for x in sorted(rows, key=lambda x: (keys.index(x.target_key), x.lang)) if _keys_match(db, x)]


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

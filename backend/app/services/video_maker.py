"""Membuat video Sensei langsung dari MANABI (docs/82).

    naskah -> suara (klon HeyGen milik admin, atau suara MANABI) -> perkiraan biaya -> [admin menekan Buat video] -> video dasar disiapkan AI Worker
    -> HeyGen menggambar ulang mulutnya -> berkas asli disimpan -> alur video yang sudah ada (latar, papan, tinjauan)

Semuanya tercatat di kolom `gen` milik baris explainer_videos, jadi pekerjaan bisa dilanjutkan setelah server dimulai ulang:
state: idle (masih naskah) | base | submit | wait | fetch | done.

Aturan saldo: tidak ada yang dikirim ke HeyGen sebelum admin menekan tombolnya. Suara klon memakai sedikit saldo saat
tombol Buat suara ditekan, dan potongan yang sudah jadi disimpan supaya tidak dibayar dua kali. Kiriman yang gagal sebelum HeyGen selesai
kembali menjadi naskah beserta alasannya. Hasil yang sudah selesai (sudah ditagih) tidak pernah dibuang: unduhannya dicoba
lagi sampai berhasil, tanpa membuat video baru."""
import hashlib
import io
import json
import logging
import re
import tempfile
import threading
import time
import uuid
from datetime import UTC, datetime, timedelta
from pathlib import Path

import numpy as np
import soundfile as sf
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai import video_script
from app.core.config import get_settings
from app.models import ExplainerVideo, User
from app.schemas.explainer_video import BaseOut, MakeIn, MakerOut, PriceOut, VoiceOut, VoicesOut, WriteIn
from app.services import audit, board_material, heygen, lesson_fill, media_service, speech, tts, video_board
from app.services.explainer_frame import fixed
from app.services.explainer_service import MAX_SECONDS, _clean, _err, _hash, material_text
from app.services.storage import StorageError, get_storage

log = logging.getLogger("app.video_maker")
ACTIVE = ("base", "submit", "wait", "fetch")
LEASE = timedelta(minutes=10)      # satu proses mengerjakan satu video. Diam selama ini = boleh diambil alih
TRACK_STALE = timedelta(minutes=5)
MAX_WAIT = timedelta(hours=6)
IDEM_LIFE = timedelta(hours=23)    # HeyGen mengingat Idempotency-Key 24 jam
POLL = 10.0
MIN_BASE = 5.0                     # detik gerak terpendek yang masih enak dilihat bila diulang
PART_GAP, LEAD = 0.55, 0.35
SENTENCE_GAP = 0.25                # jeda antar potongan suara klon
CLONE = "klon1"                    # naikkan bila cara membuat suara klon berubah
CHUNK = 350                        # huruf per potongan suara


def _now() -> datetime:
    return datetime.now(UTC)


def _age(g: dict, key: str) -> timedelta:
    return _now() - datetime.fromisoformat(g[key]) if g.get(key) else timedelta.max


def _set(x: ExplainerVideo, **changes) -> dict:
    x.gen = {**(x.gen or {"state": "idle"}), **changes}
    return x.gen


def _lock(db: Session, vid: uuid.UUID) -> ExplainerVideo | None:
    return db.scalar(select(ExplainerVideo).where(ExplainerVideo.id == vid).with_for_update().execution_options(populate_existing=True))


def state(x: ExplainerVideo) -> str:
    return (x.gen or {}).get("state", "idle")


def active(x: ExplainerVideo) -> bool:
    return x.status == "processing" and state(x) in ACTIVE


def _draft(db: Session, vid: uuid.UUID) -> ExplainerVideo:
    x = _lock(db, vid)
    if x is None:
        raise _err(404, "not_found", "Naskah tidak ditemukan")
    if x.status != "draft":
        raise _err(409, "not_editable", "Naskah ini sudah menjadi video")
    return x


def files(x: ExplainerVideo) -> list[str]:
    g = x.gen or {}
    return [k for k in ((g.get("track") or {}).get("key"), g.get("base_key")) if k]


# ------------------------------------------------------------------ naskah

def write(db: Session, user: User, vid: uuid.UUID, body: WriteIn) -> ExplainerVideo:
    """AI menulis naskah per bagian. Naskah yang sudah pernah disimpan guru hanya diganti bila diminta."""
    from app.services.ai_service import _call, ensure_ai
    ensure_ai(db, user)
    x = _draft(db, vid)
    # Naskah dari sebelum fitur ini belum bertanda, jadi dilihat dari pernah tidaknya barisnya diubah
    written = x.gen["written"] if x.gen and "written" in x.gen else x.updated_at - x.created_at > timedelta(seconds=2)
    if written and not body.replace:
        raise _err(409, "script_exists", "Naskah untuk materi ini sudah pernah ditulis. Tekan sekali lagi untuk menggantinya.")
    if board_material.reading(x):
        raise _err(409, "material_reading", "Berkas materi masih dibaca. Coba lagi sebentar lagi.")
    file = board_material.text_of(x)
    s, lang, before = x.source, x.lang, x.script
    key = x.target_key
    db.commit()  # AI bisa lama, baris jangan dikunci
    kept = s
    if not file:  # materi yang baru berupa judul dilengkapi AI dulu
        s, kept = lesson_fill.complete(db, user, key, s, body.request)
        db.commit()
    res, _ = _call(db, user, system=video_script.system(lang, body.seconds), content=video_script.prompt(material_text(s), file, body.request.strip()),
                   schema=video_script.VideoScript, prompt_version=video_script.VIDEO_SCRIPT_VERSION, purpose="video_script")
    parts = []
    for p in res.parts:
        pool = {"question": s["questions"], "answer": s["questions"], "example": s["examples"]}.get(p.kind)
        if p.kind in ("question", "answer") and not (p.ref and p.ref <= len(pool)):
            continue  # papan soal hanya untuk soal yang benar-benar ada di Question Bank
        ref = p.ref if pool is not None and p.ref and p.ref <= max(len(pool), 9) else None
        if text := _clean(p.text)[:3000]:
            parts.append({"kind": p.kind, "ref": ref, "focus_option": s["questions"][ref - 1]["answer"] if p.kind == "answer" else None, "order": [], "text": text})
    if not parts:
        raise _err(502, "ai_empty", "AI tidak menghasilkan naskah. Coba lagi.")
    x = _draft(db, vid)
    if x.script != before:
        raise _err(409, "script_changed", "Naskahnya diubah saat AI menulis, jadi hasil AI tidak dipakai. Coba lagi.")

    def greet(kind: str) -> dict:
        return {"kind": kind, "ref": None, "focus_option": None, "order": [], "text": fixed(kind)["say"]["ja"]}
    if s.get("ai_written"):
        x.source, x.source_hash = s, _hash(kept)
    x.script = [greet("opening"), *parts, greet("closing")]
    _set(x, written=True, error=None)
    audit.record(db, "explainer_video.script_ai", user.id, "explainer_video", str(x.id))
    return x


def script(x: ExplainerVideo) -> list[dict]:
    from app.services.explainer_video import _greeted
    return _greeted(x.script)


def fingerprint(x: ExplainerVideo, voice: str | None) -> str:
    """voice kosong = suara MANABI."""
    return hashlib.sha256(json.dumps([speech.VERSION, x.lang, [p["text"] for p in script(x)], *([CLONE, voice] if voice else [])], ensure_ascii=False).encode()).hexdigest()


# ------------------------------------------------------------------ suara

def _voice_lang(text: str, lang: str) -> str:
    """Kalimat campuran dibacakan dua mesin suara, kalimat yang seluruhnya Jepang selalu suara Jepang."""
    from app.services.explainer_video import voice_lang
    if not re.search(r"[A-Za-zÀ-ÿ]", text):
        return "ja"
    return voice_lang(text, lang) if lang == "ja" else lang


def pieces(text: str) -> list[str]:
    """Kalimat digabung sampai CHUNK huruf: mesin suara punya batas panjang, dan yang sudah jadi tidak dibuat ulang."""
    out: list[str] = []
    for s in video_board.sentences(text) or [text]:
        for part in [s[i:i + CHUNK * 3] for i in range(0, len(s), CHUNK * 3)]:
            if out and len(out[-1]) + len(part) <= CHUNK:
                out[-1] += part if video_board.japanese(part[:1]) else f" {part}"
            else:
                out.append(part)
    return out


def voices() -> VoicesOut:
    """Suara yang bisa dipilih. Suara klon di akun HeyGen dibaca langsung, jadi admin tidak menyalin Voice ID."""
    if not heygen.configured():
        return VoicesOut(items=[], note="Kunci API HeyGen belum diisi, jadi hanya suara MANABI yang bisa dipakai.")
    try:
        found = heygen.voices()
    except heygen.HeyGenError as e:
        return VoicesOut(items=[], note=f"Suara dari HeyGen tidak bisa dibaca: {e}")
    return VoicesOut(items=[VoiceOut(id=v.id, name=v.name, preview=v.preview) for v in found],
                     char_price=heygen.VOICE_PRICE, note=None if found else "Belum ada suara di My Voices akun HeyGen ini.")


def clone_text(text: str) -> str:
    """Tanda yang hanya untuk papan tidak ikut dibacakan."""
    return " ".join(re.sub(r"[〜～]", "", text).split())


def _clone_lang(text: str) -> str | None:
    """Kalimat campuran dibiarkan dikenali HeyGen, supaya bagian Jepangnya tidak dibaca dengan aturan bahasa lain."""
    return None if re.search(r"[A-Za-zÀ-ÿ]", text) else "ja"


def _clone(voice: str, text: str, lang: str, engine: str | None) -> tuple[bytes, str]:
    """(suara, mesin yang dipakai). Yang sudah pernah dibuat diambil dari penyimpanan, tidak dibayar lagi.
    engine kosong = potongan pertama. Setelah itu mesinnya tetap, supaya suaranya tidak berganti di tengah video."""
    say = clone_text(text)
    hint = _clone_lang(say) or (None if video_board.japanese(say) else lang)
    st = get_storage()
    h = hashlib.sha256(json.dumps([CLONE, voice, hint, say], ensure_ascii=False).encode()).hexdigest()
    keys = {e: f"tts/{CLONE}/{e}/{h[:2]}/{h}.audio" for e in heygen.ENGINES if engine in (None, e)}
    for e, key in keys.items():
        try:
            return st.get(key), e
        except StorageError:  # belum pernah dibuat
            continue
    use, n = engine or heygen.ENGINES[0], 0
    while True:
        try:
            data = heygen.speak(voice, say, hint, use)
            break
        except heygen.HeyGenError as e:
            if e.status == 400 and hint is None:  # bahasanya tidak dikenali
                hint = lang
            elif e.status == 400 and engine is None and use == heygen.ENGINES[0]:  # klon lama, ditolak mesin yang sekarang
                use = heygen.ENGINES[1]
            elif e.temporary and n < 3:
                n += 1
                time.sleep(max(e.wait, 5.0 * n))
            else:
                raise
    try:
        st.put_at(keys[use], data, "application/octet-stream")
    except StorageError as e:
        log.warning("Suara klon tidak tersimpan: %s", e)
    return data, use


def start_track(db: Session, user: User, vid: uuid.UUID, voice: str | None) -> ExplainerVideo:
    """Buat suara seluruh naskah. voice = Voice ID dari My Voices HeyGen, kosong = suara MANABI tanpa saldo."""
    x = _draft(db, vid)
    empty = sum(not p["text"].strip() for p in x.script)
    if empty:
        raise _err(422, "empty_parts", f"{empty} bagian naskah masih kosong. Isi atau hapus dulu.")
    if len(x.script) < 3:
        raise _err(422, "empty_parts", "Naskahnya belum berisi pelajaran. Tulis dulu bagian di antara salam pembuka dan penutup.")
    name = None
    if voice:
        try:
            name = next((v.name for v in heygen.voices() if v.id == voice), None)
        except heygen.HeyGenError as e:
            raise _err(503, "heygen_voice", str(e)) from e
        if name is None:
            raise _err(422, "heygen_voice", "Suara ini sudah tidak ada di akun HeyGen. Pilih suara lain.")
    mark = fingerprint(x, voice)
    t = (x.gen or {}).get("track") or {}
    if t.get("hash") == mark and (t["state"] == "ready" or (t["state"] == "making" and _age(t, "at") < TRACK_STALE)):
        return x
    need = {_voice_lang(p, x.lang) for part in script(x) for p in pieces(part["text"])}
    if not voice and (missing := need - set(speech.languages())):
        raise _err(503, "tts_unavailable", f"Suara server untuk bahasa {', '.join(sorted(missing))} sedang tidak aktif. Coba lagi beberapa menit lagi.")
    old = t.get("key")
    _set(x, error=None, track={"id": uuid.uuid4().hex, "state": "making", "hash": mark, "voice": voice, "voice_name": name, "at": _now().isoformat(), "done": 0,
                               "total": sum(len(pieces(p["text"])) for p in x.script), "key": None, "seconds": None, "error": None})
    db.commit()
    if old:
        _remove(old)
    return x


def make_track(vid: uuid.UUID) -> None:
    """Latar belakang: satu berkas suara untuk seluruh naskah."""
    from app.db.session import SessionLocal
    with SessionLocal() as db:
        x = db.get(ExplainerVideo, vid)
        t = (x.gen or {}).get("track") if x else None
        if not t or t["state"] != "making":
            return
        todo, lang = [pieces(p["text"]) for p in script(x)], x.lang
        db.commit()

        def note(**changes) -> bool:
            y = _lock(db, vid)
            now = (y.gen or {}).get("track") if y else None
            if not now or now["id"] != t["id"]:
                db.commit()
                return False  # naskahnya sudah diganti
            _set(y, track={**now, "at": _now().isoformat(), **changes})
            db.commit()
            return True

        try:
            wave = [np.zeros(int(speech.RATE * LEAD), np.int16)]
            n, engine = 0, None
            for part in todo:
                for text in part:
                    if t.get("voice"):
                        raw, engine = _clone(t["voice"], text, lang, engine)
                        a = np.concatenate([speech._tidy(speech._decode(raw)), np.zeros(int(speech.RATE * SENTENCE_GAP), np.float32)])
                    else:
                        a = speech._decode(speech.render(text, _voice_lang(text, lang)))
                    wave.append((np.clip(a, -1, 1) * 32767).astype(np.int16))
                    n += 1
                    if not note(done=n):
                        return
                wave.append(np.zeros(int(speech.RATE * PART_GAP), np.int16))
            sound = np.concatenate(wave)
            seconds = len(sound) / speech.RATE
            if seconds > MAX_SECONDS:
                raise ValueError(f"Suaranya {seconds / 60:.1f} menit, paling lama {MAX_SECONDS // 60} menit. Pendekkan naskahnya.")
            buf = io.BytesIO()
            sf.write(buf, sound, speech.RATE, format="MP3", subtype="MPEG_LAYER_III")
            key = f"explainer-videos/{vid}/suara-{t['id']}.mp3"
            get_storage().put_at(key, buf.getvalue(), "audio/mpeg")
        except (tts.TTSUnavailable, ValueError, StorageError, heygen.HeyGenError) as e:
            note(state="failed", error=str(e)[:300])
            return
        except Exception as e:  # noqa: BLE001 - status tidak boleh menggantung
            log.exception("Suara video %s gagal: %s", vid, type(e).__name__)
            note(state="failed", error="Suara gagal dibuat. Coba lagi.")
            return
        if not note(state="ready", key=key, seconds=round(seconds, 2)):
            _remove(key)


def track(x: ExplainerVideo) -> dict | None:
    """Suara untuk naskah yang tersimpan sekarang. Naskah berubah = suaranya harus dibuat lagi."""
    t = (x.gen or {}).get("track")
    if not t or (x.status == "draft" and t["hash"] != fingerprint(x, t.get("voice"))):
        return None
    if t["state"] == "making" and _age(t, "at") > TRACK_STALE:
        return {**t, "state": "failed", "error": "Pembuatan suara terhenti. Tekan Buat suara lagi, yang sudah jadi tidak diulang."}
    return t


# ------------------------------------------------------------------ video dasar dan biaya

def _base_query():
    V = ExplainerVideo
    return select(V).where(V.original_key.is_not(None), V.parent_id.is_(None), V.fixes == [], V.gen.is_(None), V.duration >= MIN_BASE,
                           V.status.in_(("review", "approved", "rejected", "archived")), V.storage_backend == get_settings().resolved_storage_backend)


def bases(db: Session) -> list[BaseOut]:
    """Video HeyGen asli yang pernah diunggah. Hasil buatan MANABI tidak dipakai lagi sebagai dasar supaya gambarnya tidak menurun."""
    rows = db.scalars(_base_query().order_by(ExplainerVideo.created_at.desc()).limit(40))
    return [BaseOut(id=x.id, title=x.title, lang=x.lang, duration=x.duration, status=x.status, url=file_url(x.original_key, x.mime_type, f"{x.id}/base-file"), good=_good_range(x), created_at=x.created_at) for x in rows]


def _good_range(x: ExplainerVideo) -> tuple[float, float] | None:
    """Rentang gestur bagus terpanjang hasil pembacaan gestur, hanya bila detiknya memang milik berkas asli yang dipakai sebagai dasar."""
    g = getattr(x, "gestures", None) or {}
    if g.get("status") != "done" or g.get("on") != "original":
        return None
    return next(((b["start"], min(b["end"], x.duration)) for b in g.get("bases") or [] if min(b["end"], x.duration) - b["start"] >= MIN_BASE), None)


def _ready_track(x: ExplainerVideo) -> dict:
    t = track(x)
    if not t or t["state"] != "ready":
        raise _err(409, "voice_required", "Buat dan dengarkan suaranya dulu. Naskah yang diubah perlu dibuatkan suara baru.")
    return t


def price(db: Session, vid: uuid.UUID, mode: str) -> PriceOut:
    x = db.get(ExplainerVideo, vid)
    if x is None:
        raise _err(404, "not_found", "Naskah tidak ditemukan")
    seconds = _ready_track(x)["seconds"]
    db.commit()
    cost, unit, official, left, note = heygen.LIST_PRICE[mode] * seconds / 60, "usd", False, None, None
    if heygen.configured():
        try:
            cost, unit = heygen.estimate(mode, seconds)
            official = True
        except heygen.HeyGenError as e:
            note = str(e)
        try:
            left = heygen.balance()
        except heygen.HeyGenError as e:
            note = note or str(e)
    return PriceOut(mode=mode, seconds=seconds, cost=round(cost, 2), unit=unit, official=official, balance=left, key_ready=heygen.configured(), note=note)


# ------------------------------------------------------------------ membuat video

def make(db: Session, user: User, vid: uuid.UUID, body: MakeIn) -> ExplainerVideo:
    """Admin menekan Buat video. Inilah persetujuan pemakaian saldonya."""
    x = _draft(db, vid)
    t = _ready_track(x)
    if t["id"] != body.track:
        raise _err(409, "voice_changed", "Suaranya sudah berganti. Dengarkan lagi sebelum membuat video.")
    if not heygen.configured():
        raise _err(409, "heygen_key_required", "Kunci API HeyGen belum diisi. Isi dulu di Settings, bagian Video Sensei.")
    if not get_settings().remote_worker_enabled:
        raise _err(503, "worker_unavailable", "AI Worker belum aktif di server ini, jadi video dasar tidak bisa disiapkan")
    base = db.scalar(_base_query().where(ExplainerVideo.id == body.base_id))
    if base is None:
        raise _err(404, "base_missing", "Video dasar ini sudah tidak ada. Pilih yang lain.")
    end = min(body.end, base.duration)
    if end - body.start < MIN_BASE:
        raise _err(422, "base_short", f"Bagian video dasar minimal {MIN_BASE:.0f} detik")
    g = _set(x, state="base", error=None, mode=body.mode, base={"id": str(base.id), "title": base.title, "start": round(body.start, 2), "end": round(end, 2)},
             seconds=t["seconds"], nonce=uuid.uuid4().hex, base_key=None, assets=None, lipsync_id=None, submitted_at=None, lease=None, tries=0, by=str(user.id))
    x.status, x.error, x.progress, x.attempts, x.seen_at = "processing", None, 0, 0, None
    audit.record(db, "explainer_video.make", user.id, "explainer_video", str(x.id), meta={"mode": g["mode"], "seconds": g["seconds"], "base": g["base"]["id"]})
    return x


def base_job(db: Session, x: ExplainerVideo) -> dict:
    """Tugas AI Worker: gerak dari video dasar diulang sampai sepanjang suaranya, lalu suara itu dipasang di dalamnya."""
    from app.services.explainer_video import result_key
    b = db.get(ExplainerVideo, uuid.UUID(x.gen["base"]["id"]))
    if b is None or not b.original_key:
        raise _err(503, "base_missing", "Video dasarnya sudah dihapus")
    st = get_storage(b.storage_backend)
    return {"make_base": {"url": st.presign_get(b.original_key, mime=b.mime_type), "voice": get_storage().presign_get(x.gen["track"]["key"], mime="audio/mpeg"),
                          "start": x.gen["base"]["start"], "end": x.gen["base"]["end"],
                          "seconds": x.gen["seconds"] + 0.1, "max_bytes": heygen.ASSET_MAX - 2 * 1024 * 1024},
            "upload": get_storage("s3").presign_upload(result_key(x), "video/mp4", heygen.ASSET_MAX, ttl=3 * 3600)}


def base_done(x: ExplainerVideo, key: str) -> None:
    _set(x, state="submit", base_key=key, lease=None)
    x.progress = 100


def back(x: ExplainerVideo, message: str) -> None:
    """Kembali menjadi naskah beserta alasannya. Suara dan naskahnya tetap ada, jadi tinggal menekan Buat video lagi."""
    _set(x, state="idle", error=message[:400], lease=None, base_key=None)
    x.status, x.error, x.progress, x.seen_at = "draft", None, 0, None


def _remove(*keys: str) -> None:
    for k in keys:
        try:
            get_storage().delete(k)
        except StorageError as e:
            log.warning("Berkas sementara tidak terhapus: %s", e)


def kick(vid: uuid.UUID) -> None:
    threading.Thread(target=run, args=(vid,), daemon=True, name=f"heygen-{vid}").start()


def ensure(x: ExplainerVideo) -> None:
    """Dipanggil saat status dibaca: lanjutkan pekerjaan yang terputus, mis. karena server dimulai ulang."""
    if active(x) and state(x) != "base" and (not x.gen.get("lease") or _age(x.gen, "lease_at") > LEASE):
        kick(x.id)


def resume(x: ExplainerVideo) -> bool:
    """Tombol Proses ulang untuk video yang berhenti di tengah HeyGen. Tidak pernah membuat video kedua."""
    if x.original_key or state(x) not in ACTIVE[1:]:
        return False
    _set(x, lease=None, tries=0, waiting_since=_now().isoformat())
    return True


def run(vid: uuid.UUID) -> None:
    from app.db.session import SessionLocal
    lease = uuid.uuid4().hex
    with SessionLocal() as db:
        x = _lock(db, vid)
        if x is None or not active(x) or state(x) == "base" or (x.gen.get("lease") and _age(x.gen, "lease_at") <= LEASE):
            return
        _set(x, lease=lease, lease_at=_now().isoformat(), waiting_since=x.gen.get("waiting_since") or _now().isoformat())
        db.commit()
        while True:
            try:
                pause = _step(db, vid, lease)
            except heygen.HeyGenError as e:
                db.rollback()
                pause = _trouble(db, vid, lease, e)
            except Exception as e:  # noqa: BLE001 - satu kesalahan tidak boleh menghilangkan video yang sudah dibayar
                log.exception("Video %s dari HeyGen terhenti: %s", vid, type(e).__name__)
                db.rollback()
                pause = _trouble(db, vid, lease, heygen.HeyGenError("Penyimpanan atau server sedang bermasalah", temporary=True))
            if pause is None:
                return
            time.sleep(pause)


def _mine(db: Session, vid: uuid.UUID, lease: str) -> ExplainerVideo | None:
    x = _lock(db, vid)
    if x is None or not active(x) or x.gen.get("lease") != lease:
        db.commit()
        return None
    _set(x, lease_at=_now().isoformat())
    return x


def _trouble(db: Session, vid: uuid.UUID, lease: str, e: heygen.HeyGenError) -> float | None:
    x = _mine(db, vid, lease)
    if x is None:
        return None
    g = x.gen
    log.warning("Video %s, tahap %s: %s", vid, g["state"], e)
    tries = _set(x, tries=g.get("tries", 0) + 1)["tries"]
    if e.temporary and tries < 8:
        db.commit()
        return max(e.wait, min(60.0, POLL * tries))
    if g["state"] == "submit" and not e.temporary:  # ditolak HeyGen, jadi belum ada yang dibuat
        base = g.get("base_key")
        back(x, str(e))
        db.commit()
        if base:
            _remove(base)
        return None
    # Mungkin sudah dibuat dan ditagih: jangan dibuang, dilanjutkan lewat Proses ulang dengan kiriman yang sama
    x.status, x.error = "failed", f"{e}. Tekan Proses ulang untuk melanjutkan. Video yang sama tidak dibuat dua kali."
    _set(x, lease=None)
    db.commit()
    return None


def _step(db: Session, vid: uuid.UUID, lease: str) -> float | None:
    """Satu langkah. Mengembalikan jeda sebelum langkah berikutnya, None = selesai atau bukan milik proses ini lagi."""
    x = _mine(db, vid, lease)
    if x is None:
        return None
    g, title, user = dict(x.gen), x.title, x.created_by
    db.commit()  # jangan menahan baris selama bicara dengan HeyGen
    if g["state"] == "submit":
        return _submit(db, vid, lease, g, title)
    if g["state"] == "wait":
        got = heygen.get(g["lipsync_id"])
        if got.status == "failed":
            x = _mine(db, vid, lease)
            if x:
                back(x, f"HeyGen gagal membuat video ini: {(got.message or 'tanpa keterangan').rstrip('. ')}. Menurut HeyGen, kiriman yang gagal tidak ditagih.")
                db.commit()
                if g.get("base_key"):
                    _remove(g["base_key"])
            return None
        if got.status != "completed" or not got.url:
            if _age(g, "waiting_since") > MAX_WAIT:
                raise heygen.HeyGenError("HeyGen belum selesai setelah 6 jam")
            if g.get("tries") and (x := _mine(db, vid, lease)):
                _set(x, tries=0)
                db.commit()
            return POLL
        x = _mine(db, vid, lease)
        if x is None:
            return None
        _set(x, state="fetch", tries=0)
        db.commit()
        return 0
    return _fetch(db, vid, lease, g, user)


def _submit(db: Session, vid: uuid.UUID, lease: str, g: dict, title: str) -> float | None:
    if _age(g, "submitted_at") > IDEM_LIFE and g.get("submitted_at"):
        raise heygen.HeyGenError("Kiriman ini sudah lebih dari sehari dan belum jelas hasilnya. Periksa daftar video di HeyGen sebelum membuat lagi")
    assets = g.get("assets")
    if not assets:
        with tempfile.TemporaryDirectory() as tmp:
            st = get_storage()
            video = st.download_to(g["base_key"], Path(tmp) / "dasar.mp4")
            audio = st.download_to(g["track"]["key"], Path(tmp) / "suara.mp3")
            assets = {"video": heygen.upload(video, "dasar.mp4", "video/mp4", f"{g['nonce']}-video"),
                      "audio": heygen.upload(audio, "suara.mp3", "audio/mpeg", f"{g['nonce']}-audio")}
    x = _mine(db, vid, lease)
    if x is None:
        return None
    _set(x, assets=assets, submitted_at=g.get("submitted_at") or _now().isoformat())
    db.commit()
    made = heygen.create(assets["video"], assets["audio"], g["mode"], f"MANABI {title}", f"{g['nonce']}-video-baru")
    x = _mine(db, vid, lease)
    if x is None:
        log.error("Video HeyGen %s selesai dikirim tetapi barisnya %s sudah berubah", made, vid)
        return None
    _set(x, state="wait", lipsync_id=made, tries=0, waiting_since=_now().isoformat())
    db.commit()
    return POLL


def _fetch(db: Session, vid: uuid.UUID, lease: str, g: dict, user: uuid.UUID | None) -> float | None:
    from app.services import explainer_video as ev
    got = heygen.get(g["lipsync_id"])  # tautan hasil berumur pendek, jadi selalu diminta baru
    if not got.url:
        raise heygen.HeyGenError("Tautan hasil video belum tersedia", temporary=True)
    key = f"explainer-videos/{vid}/asli-{g['nonce'][:12]}.mp4"
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / "hasil.mp4"
        size = heygen.download(got.url, path, media_service.VIDEO_MAX_MB * 1024 * 1024)
        get_storage().upload_file(path, key, "video/mp4")
    x = _mine(db, vid, lease)
    if x is None:
        return None
    temp = files(x)
    _set(x, state="done", lease=None, tries=0, base_key=None, assets=None, track={**x.gen["track"], "key": None})
    x.original_key, x.storage_backend, x.mime_type, x.size_bytes = key, get_settings().resolved_storage_backend, "video/mp4", size
    x.filename = f"{x.title[:60]} (dibuat di MANABI).mp4"
    x.progress, x.attempts, x.seen_at = 0, 0, None
    db.commit()
    _remove(*temp)
    ev.dispatch(db, x)  # selanjutnya sama dengan video yang diunggah: latar, papan, lalu tinjauan admin
    return None


# ------------------------------------------------------------------ keluaran

def out(x: ExplainerVideo) -> MakerOut | None:
    if x.gen is None and x.status != "draft":
        return None
    g, t = x.gen or {}, track(x)
    return MakerOut(state=state(x), written=bool(g.get("written")), unsourced=bool(x.source.get("ai_written")) and not x.board_material, error=g.get("error"), mode=g.get("mode"), base=g.get("base"), seconds=g.get("seconds"),
                    track=None if t is None else {k: t[k] for k in ("id", "state", "done", "total", "seconds", "error")} | {"voice": t.get("voice")})


def voice_credit(x: ExplainerVideo) -> str | None:
    """Nama mesin suara yang wajib disebut bila video ini memakai suara buatan mesin."""
    clone = state(x) == "done" and bool(((x.gen or {}).get("track") or {}).get("voice"))
    said = [p["text"] for p in x.script] if state(x) == "done" and not clone else []
    said += [f["text"] for f in x.fixes if f["action"] == "voice"]
    names = ["HeyGen Voice"] if clone else []
    if said:
        names += [tts.credit("male"), *([speech.MULTI_CREDIT] if any(_voice_lang(t, x.lang) != "ja" for t in said) else [])]
    return ", ".join(names) or None


def file_url(key: str, mime: str, path: str) -> str:
    from app.services.explainer_video import URL_TTL
    if get_settings().resolved_storage_backend == "s3":
        return get_storage("s3").presign_get(key, mime=mime, ttl=URL_TTL)
    return f"/api/v1/admin/explainer-videos/{path}"  # development


def track_response(db: Session, vid: uuid.UUID):
    x = db.get(ExplainerVideo, vid)
    t = track(x) if x else None
    if not t or not t["key"]:
        raise _err(404, "not_found", "Suaranya belum dibuat")
    return t["key"], "audio/mpeg"


def base_response(db: Session, vid: uuid.UUID):
    x = db.scalar(_base_query().where(ExplainerVideo.id == vid))
    if x is None:
        raise _err(404, "not_found", "Video dasar tidak ditemukan")
    return x.original_key, x.mime_type



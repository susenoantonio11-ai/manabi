"""Sulih suara video Sensei dalam bahasa pilihan siswa (docs/103), tanpa HeyGen dan tanpa saldo.

Videonya tetap satu. Terjemahan subtitle (docs/102) dibacakan mesin suara di server, lalu disusun menjadi SATU berkas
suara sepanjang video, sehingga pemutar cukup menjalankannya bersama video yang dibisukan. Kalimat yang seluruhnya bahasa
Jepang tidak dibuat ulang: suara Sensei sendiri diambil dari videonya. Hasilnya dibuat sekali dan dipakai semua siswa.
Terjemahan, ucapan, atau waktunya berubah = alamat hash-nya berubah, jadi suaranya dibuat ulang sendiri."""
from __future__ import annotations

import hashlib
import io
import json
import logging
import queue
import re
import tempfile
import threading
import time
import uuid
from datetime import UTC, datetime
from pathlib import Path

import numpy as np
import soundfile as sf
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import SessionLocal
from app.models import ExplainerSubtitle, ExplainerVideo, User
from app.schemas.subtitle import DubOut
from app.services import clone_voice, speech, spoken_script, subtitles, tts
from app.services.ai_service import _err
from app.services.storage import get_storage

log = logging.getLogger("app.dubbing")
VERSION = "dub1"  # naikkan bila cara menyusun suara berubah, supaya suara lama dibuat ulang
RATE = speech.RATE
# Bahasa siswa yang benar-benar didukung mesin suara yang terpasang. zh, th, tl, my, km, dan ne belum ada.
LANGS = ("id", "en", "ja", "ko", "vi", "es")
FASTEST = 1.4      # lebih cepat dari ini sulit diikuti pelajar
FASTEST_OF = {"vi": 1.25}  # tempo dasarnya sudah dinaikkan (speech.PACE), di atas ini mulai ada kata yang tidak jelas
LATE = 1.5         # ucapan boleh tertinggal sekian detik dari videonya sebelum temponya dipercepat
GAP = 0.12         # jeda terpendek antar ucapan
JOIN = 14.0        # kalimat yang terpotong disatukan paling panjang sekian detik
STALE = 120        # detik tanpa kabar = pembuatnya berhenti (server baru dipasang), dikerjakan ulang
_KANA = re.compile(r"[ぁ-ゖ一-鿿々]")
_END = re.compile(r"[.!?。！？…][\"'」』）)]*$")

_jobs: queue.Queue[tuple[uuid.UUID, str, str]] = queue.Queue()
_waiting: set[tuple[uuid.UUID, str, str]] = set()  # antrean proses ini, supaya yang menunggu lama tidak dianggap berhenti
_guard = threading.Lock()
_worker: threading.Thread | None = None


def original(text: str) -> bool:
    """Suara Sensei sendiri dipakai. Tulisan yang seluruhnya katakana biasanya ucapan Indonesia yang salah didengar mesin."""
    return subtitles._only_japanese(text) and bool(_KANA.search(text))


def lines(x: ExplainerVideo, done: dict, lang: str) -> list[dict]:
    """Ucapan yang disusun: {start, end, text, lang}. text None = suara Sensei dari video.
    Kalimat yang terpotong di beberapa baris disatukan supaya nadanya tidak putus."""
    said = [c for c in x.captions if not c.get("note") and c["text"].strip()]
    total = float(x.duration or (said[-1]["end"] if said else 0))
    sure = spoken_script.sure(x)
    out: list[dict] = []
    for i, c in enumerate(said):
        start, end = float(c["start"]), float(said[i + 1]["start"]) if i + 1 < len(said) else total
        if original(c["text"]) or (sure and subtitles._only_japanese(c["text"])):
            out.append({"start": start, "end": end, "text": None, "lang": "ja"})
            continue
        text = done.get(c["text"])
        # Kalimat yang tidak diterjemahkan dibacakan dalam bahasa aslinya, tidak dilewati
        item = {"start": start, "end": end, "text": text or c["text"], "lang": lang if text else x.lang}
        last = out[-1] if out else None
        if last and last["text"] and last["lang"] == item["lang"] and not _END.search(last["text"]) and end - last["start"] <= JOIN:
            last["text"], last["end"] = f"{last['text']} {item['text']}", end
        else:
            out.append(item)
    return out


def digest(x: ExplainerVideo, items: list[dict], lang: str) -> str:
    raw = json.dumps([VERSION, x.video_key, lang, x.duration, items], ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(raw.encode()).hexdigest()


def key_of(h: str) -> str:
    return f"tts/{VERSION}/{h[:2]}/{h}.mp3"


# ------------------------------------------------------------------ susunan waktu

def place(starts: list[float], lengths: list[float]) -> list[float]:
    """Tiap ucapan mulai pada waktunya, atau sesudah ucapan sebelumnya selesai."""
    out, free = [], 0.0
    for s, n in zip(starts, lengths, strict=True):
        at = max(s, free)
        out.append(at)
        free = at + n + GAP
    return out


def tempo(items: list[dict], lengths: list[float], total: float, fastest: float = FASTEST) -> float:
    """Satu tempo untuk seluruh video, yang paling pelan yang masih mengikuti gambarnya. Suara Sensei tidak pernah dipercepat."""
    starts = [i["start"] for i in items]
    speed = 1.0
    while speed < fastest - 1e-9:
        n = [d if i["text"] is None else d / speed for i, d in zip(items, lengths, strict=True)]
        at = place(starts, n)
        if max((a - s for a, s in zip(at, starts, strict=True)), default=0) <= LATE and (not at or at[-1] + n[-1] <= total + 0.3):
            break
        speed = round(speed + 0.05, 2)
    return speed


def _quiet(a: np.ndarray, at: float, reach: float = 0.35) -> int:
    """Titik paling senyap di sekitar batas kalimat, supaya potongan kata tetangganya tidak ikut."""
    step = int(RATE * 0.02)
    lo, hi = max(0, int((at - reach) * RATE)), min(len(a), int((at + reach) * RATE))
    if hi - lo < step * 4:
        return min(len(a), max(0, int(at * RATE)))
    frames = a[lo:lo + (hi - lo) // step * step].reshape(-1, step)
    power = np.convolve((frames ** 2).mean(axis=1), np.ones(3) / 3, mode="same")
    # Di antara yang sama senyapnya, pilih yang paling dekat dengan batasnya
    near = np.abs(np.arange(len(power)) * step + lo - at * RATE) / RATE
    return lo + int(np.argmin(np.sqrt(power) + near * 0.004)) * step


def _own(sound: np.ndarray, item: dict) -> np.ndarray:
    a = sound[_quiet(sound, item["start"]):_quiet(sound, item["end"])]
    return speech._tidy(a.copy())


def _sound(x: ExplainerVideo) -> np.ndarray:
    with tempfile.TemporaryDirectory() as d:
        path = get_storage(x.storage_backend).download_to(x.video_key, Path(d) / "v.mp4")
        return speech._decode(clone_voice.sound_of(path))


def _say(item: dict, speed: float) -> np.ndarray:
    for n in range(4):
        try:
            got = speech.pieces(item["text"], item["lang"], "male", speed)
            return np.concatenate(got[:-1]) if got else np.zeros(0, dtype="float32")
        except tts.TTSUnavailable:
            if n == 3:
                raise
            time.sleep(3 * (n + 1))
    raise AssertionError


def compose(items: list[dict], total: float, sound: np.ndarray | None, lang: str, tick=lambda n: None) -> bytes:
    """Satu MP3 sepanjang video. Dibacakan dulu dengan tempo biasa, lalu diulang lebih cepat hanya bila tidak muat."""
    clips = []
    for i, x in enumerate(items):
        clips.append(_own(sound, x) if x["text"] is None and sound is not None else _say(x, 1.0) if x["text"] else np.zeros(0, dtype="float32"))
        tick(i + 1)
    speed = tempo(items, [len(c) / RATE for c in clips], total, FASTEST_OF.get(lang, FASTEST))
    if speed > 1:
        for i, x in enumerate(items):
            if x["text"] is not None:
                clips[i] = _say(x, speed)
            tick(len(items) + i + 1)
    at = place([x["start"] for x in items], [len(c) / RATE for c in clips])
    end = max([total, *(a + len(c) / RATE for a, c in zip(at, clips, strict=True))])
    track = np.zeros(int(end * RATE) + 1, dtype="float32")
    for a, c in zip(at, clips, strict=True):
        n = int(a * RATE)
        track[n:n + len(c)] += c[:len(track) - n]
    buf = io.BytesIO()
    # Laju tetap: pemutar bisa melompat ke detik yang tepat
    sf.write(buf, track, RATE, format="MP3", subtype="MPEG_LAYER_III", bitrate_mode="CONSTANT", compression_level=0.7)
    return buf.getvalue()


# ------------------------------------------------------------------ antrean

def _now() -> float:
    return datetime.now(UTC).timestamp()


def _row(db: Session, vid: uuid.UUID, lang: str) -> ExplainerSubtitle | None:
    return db.scalar(select(ExplainerSubtitle).filter_by(video_id=vid, lang=lang).with_for_update().execution_options(populate_existing=True))


def _note(vid: uuid.UUID, lang: str, h: str, **kw) -> None:
    with SessionLocal() as db:
        row = _row(db, vid, lang)
        if row and (row.dub or {}).get("hash") == h:
            row.dub = {**row.dub, **kw, "at": _now()}
            db.commit()


def _make(vid: uuid.UUID, lang: str, h: str) -> None:
    with SessionLocal() as db:
        x, row = db.get(ExplainerVideo, vid), _row(db, vid, lang)
        if x is None or row is None or (row.dub or {}).get("hash") != h or row.dub["state"] == "ready":
            return
        items = lines(x, dict(row.lines), lang)
        if digest(x, items, lang) != h:  # isinya berubah saat mengantre, permintaan berikutnya memakai yang baru
            row.dub = None
            db.commit()
            return
        db.expunge(x)
        db.rollback()
    sound = _sound(x) if any(i["text"] is None for i in items) else None

    def tick(n: int) -> None:
        _note(vid, lang, h, done=n)
        for job in list(_waiting):
            if job != (vid, lang, h):
                _note(*job)

    data = compose(items, float(x.duration or items[-1]["end"]), sound, lang, tick)
    get_storage().put_at(key_of(h), data, "audio/mpeg")
    _note(vid, lang, h, state="ready", credits=credits(items))


def credits(items: list[dict]) -> list[str]:
    said = [i for i in items if i["text"]]
    out = [speech.MULTI_CREDIT] if any(i["lang"] != "ja" for i in said) else []
    if any(i["lang"] == "ja" or any(p[1] for p in speech.parts(i["text"], i["lang"])) for i in said):
        out.append(tts.credit("male"))
    return out


def _run() -> None:
    while True:
        vid, lang, h = _jobs.get()
        try:
            _make(vid, lang, h)
        except Exception as e:  # noqa: BLE001 - alasannya ditulis untuk siswa, tombol Coba lagi mengantrekannya lagi
            log.exception("Sulih suara gagal: %s", type(e).__name__)
            try:
                _note(vid, lang, h, state="failed", error=str(e) if isinstance(e, tts.TTSUnavailable) else "Sulih suara gagal dibuat")
            except Exception:  # noqa: BLE001 - database putus: dianggap berhenti sesudah STALE detik
                log.exception("Status sulih suara tidak tersimpan")
        finally:
            _waiting.discard((vid, lang, h))
            _jobs.task_done()


def _queue(vid: uuid.UUID, lang: str, h: str) -> None:
    global _worker
    with _guard:
        if _worker is None or not _worker.is_alive():
            _worker = threading.Thread(target=_run, name="dubbing", daemon=True)
            _worker.start()
        if (vid, lang, h) in _waiting:
            return
        _waiting.add((vid, lang, h))
    _jobs.put((vid, lang, h))


def available() -> list[str]:
    """Bahasa sulih suara yang bisa dipakai saat ini. Kosong = mesin suara server tidak berjalan."""
    return list(LANGS) if "en" in speech.languages() else []


def get(db: Session, user: User, x: ExplainerVideo, lang: str, *, retry: bool = False) -> DubOut:
    if lang not in LANGS or lang == x.lang:
        raise _err(422, "dub_unsupported", "Bahasa ini belum punya sulih suara")
    texts = [c["text"] for c in x.captions if not c.get("note")]
    sub = subtitles.get(db, user, "video", x.id, x.title, texts, lang, spoken_script.sure(x))
    if sub.state != "ready":
        return DubOut(lang=lang, state="translating", done=len(sub.lines), total=len(set(texts)))  # type: ignore[arg-type]
    row = _row(db, x.id, lang)
    if row is None:
        raise _err(422, "dub_unsupported", "Video ini tidak punya ucapan yang perlu disulih")
    items = lines(x, dict(row.lines), lang)
    h = digest(x, items, lang)
    d = row.dub or {}
    if d.get("hash") == h and d["state"] == "ready":
        return DubOut(lang=lang, state="ready", url=url(x.id, h), credits=d.get("credits") or [])  # type: ignore[arg-type]
    if d.get("hash") == h and d["state"] == "failed" and not retry:
        return DubOut(lang=lang, state="failed", message=d.get("error"))  # type: ignore[arg-type]
    if d.get("hash") != h or d["state"] == "failed" or _now() - d.get("at", 0) > STALE:
        if not available():
            raise _err(503, "tts_unavailable", "Mesin suara server sedang tidak aktif")
        d = row.dub = {"hash": h, "state": "making", "done": 0, "total": len(items) * 2, "at": _now()}
        db.commit()
        _queue(x.id, lang, h)
    return DubOut(lang=lang, state="making", done=d["done"], total=d["total"])  # type: ignore[arg-type]


def stored(db: Session, x: ExplainerVideo, lang: str) -> DubOut:
    """Untuk tamu (docs/166): hanya sulih suara yang sudah jadi, tidak pernah menerjemahkan atau membuat suara."""
    row = _row(db, x.id, lang) if lang in LANGS and lang != x.lang else None
    d = (row.dub or {}) if row else {}
    if row is None or d.get("state") != "ready" or d.get("hash") != digest(x, lines(x, dict(row.lines), lang), lang):
        raise _err(409, "dub_not_ready", "Suara bahasa ini belum tersedia di materi contoh. Pilih bahasa lain.")
    return DubOut(lang=lang, state="ready", url=url(x.id, d["hash"]), credits=d.get("credits") or [])  # type: ignore[arg-type]


def url(vid: uuid.UUID, h: str) -> str:
    if get_settings().resolved_storage_backend != "s3":
        return f"/api/v1/study/explainers/videos/{vid}/dub/{h}"  # development
    return get_storage("s3").presign_get(key_of(h), mime="audio/mpeg")

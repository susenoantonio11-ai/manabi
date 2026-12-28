"""Suara pembahasan マナビ先生 (docs/61): satu file audio utuh per adegan, dibuat sekali di VPS lalu disimpan.

Bagian Jepang dibacakan VOICEVOX (penutur Jepang), bagian Indonesia dan Inggris dibacakan Supertonic 3. Potongannya
disamakan kerasnya, heningnya dirapikan, lalu disambung di sini, sehingga browser hanya memutar satu file per adegan:
tidak ada celah atau permintaan tambahan di tengah kalimat. Hasil disimpan di object storage dengan alamat hash isi, jadi
putaran berikutnya (semua siswa) tidak memakai mesin suara lagi dan tetap ada setelah deploy.

Lisensi: Supertonic 3 kode MIT, model OpenRAIL-M (boleh komersial, wajib menyebut bahwa suara dibuat mesin). UI menyebutnya."""
from __future__ import annotations

import hashlib
import io
import itertools
import logging
import queue
import re
import threading
import time
from collections import OrderedDict
from typing import Literal

import httpx
import numpy as np
import soundfile as sf

from app.core.config import get_settings
from app.services import clone_voice, heygen, storage, tts

log = logging.getLogger("app.speech")
Lang = Literal["id", "ja", "en", "ko", "vi", "es"]
MULTI_LANGS = ("id", "en", "ko", "vi", "es")  # bahasa siswa yang dibacakan Supertonic 3
VERSION = "v1"  # suara klon. JANGAN dinaikkan tanpa persetujuan user: semua ucapannya akan dibayar lagi
SERVER_VERSION = "v2"  # suara server (gratis). Naikkan bila suara, kecepatan, atau cara membuatnya berubah (docs/185)
RATE = 44100
MULTI_VOICE = {"male": "M1", "female": "F1"}
MULTI_CREDIT = "Supertonic 3"
PACE = {"vi": 1.3}  # tempo bawaan mesin untuk Vietnam terlalu lambat (9 huruf per detik, bahasa lain 15), diukur 2026-12-24
MAX_CHARS = 1500

_JA_CH = r"\u3040-\u30ff\u3400-\u9fff々"
_JA_ANY = _JA_CH + r"〆ー〜～、。「」『』（）？！\s"
_JA = re.compile(f"[{_JA_ANY}]*[{_JA_CH}]+[{_JA_ANY}]*")
_JA_SENT = re.compile(r"[^。！？!?]+[。！？!?]?[」』]?")
_known: set[str] = set()  # audio yang pasti sudah tersimpan
_mem: OrderedDict[str, bytes] = OrderedDict()
_MEM_MAX = 40
_guard = threading.Lock()
_locks: dict[str, threading.Lock] = {}
_multi_lock = threading.Lock()  # Supertonic mengerjakan satu permintaan pada satu waktu


def multi_enabled() -> bool:
    return bool(get_settings().tts_multi_url)


_multi_seen: tuple[float, bool] = (0.0, False)


def languages() -> list[str]:
    """Bahasa yang benar-benar punya suara server saat ini (status mesin diperiksa paling sering tiap 30 detik)."""
    global _multi_seen
    out = ["ja"] if tts.enabled() else []
    if multi_enabled():
        at, ok = _multi_seen
        if not at or time.monotonic() - at > 30:
            try:
                ok = httpx.get(f"{get_settings().tts_multi_url.rstrip('/')}/v1/health", timeout=3).is_success
            except httpx.HTTPError:
                ok = False
            _multi_seen = (time.monotonic(), ok)
        if ok and out:  # ucapan campuran juga membutuhkan suara Jepang
            out += MULTI_LANGS
    return out


def _latin(s: str) -> str:
    """Teks Indonesia/Inggris siap baca: simbol tidak ikut dibaca."""
    s = re.sub(r"[*#`|〜～★☆＿_「」『』（）()\"“”]", " ", s).replace("+", ", ")
    return re.sub(r"\s+", " ", s).strip()


def parts(text: str, lang: Lang) -> list[tuple[str, bool, float]]:
    """(teks, Jepang?, jeda sesudahnya dalam detik)."""
    text = " ".join(text.split())
    out: list[tuple[str, bool, float]] = []

    def ja(chunk: str) -> None:
        sents = [m.group().strip() for m in _JA_SENT.finditer(chunk)]
        sents = [x for x in sents if re.search(f"[{_JA_CH}0-9A-Za-z０-９]", x)]
        for i, x in enumerate(sents):
            end = bool(re.search(r"[。！？!?]", x[-2:]))
            out.append((x.strip("　 "), True, 0.42 if end else 0.0 if i < len(sents) - 1 else 0.10))

    def other(chunk: str) -> None:
        t = _latin(chunk)
        if re.search(r"\w", t):
            out.append((t.lstrip(".,;:!? "), False, 0.38 if t[-1] in ".!?" else 0.2 if t[-1] in ",:;" else 0.08))
        elif out and re.search(r"[.!?]", t):  # tanda baca setelah kutipan Jepang: jeda akhir kalimat
            a, b, gap = out[-1]
            out[-1] = (a, b, max(gap, 0.38))

    if lang == "ja":
        ja(text)
        return out
    at = 0
    for m in _JA.finditer(text):
        other(text[at:m.start()])
        ja(m.group())
        at = m.end()
        # Tanda baca Latin tepat setelah kutipan Jepang menentukan jedanya
        nxt = text[at:at + 1]
        if out and nxt and nxt in ".!?,":
            a, b, gap = out[-1]
            out[-1] = (a, b, max(gap, 0.38 if nxt != "," else 0.2))
    other(text[at:])
    return out


def _decode(raw: bytes) -> np.ndarray:
    a, r = sf.read(io.BytesIO(raw), dtype="float32", always_2d=True)
    a = a.mean(axis=1)
    if r != RATE and len(a):
        n = int(len(a) * RATE / r)
        a = np.interp(np.arange(n) * (r / RATE), np.arange(len(a)), a).astype("float32")
    return a


def _tidy(a: np.ndarray) -> np.ndarray:
    """Buang hening di ujung dan samakan kerasnya antar mesin suara."""
    if not len(a):
        return a
    loud = np.flatnonzero(np.abs(a) > 0.003)  # rendah, supaya desah akhir kata seperti "contoh" tidak terpotong
    if not len(loud):
        return a[:0]
    pad = int(RATE * 0.03)
    a = a[max(0, loud[0] - pad):loud[-1] + pad * 3]
    voiced = a[np.abs(a) > 0.02]
    rms = float(np.sqrt(np.mean(voiced ** 2))) if len(voiced) else 0.0
    if rms > 0:
        a = a * min(4.0, 0.13 / rms)
    peak = float(np.max(np.abs(a)))
    if peak > 0.89:  # lengkung halus agar tidak pecah di speaker kecil
        a = np.tanh(a / 0.89) * 0.89
    n = min(len(a) // 2, int(RATE * 0.008))
    if n:
        ramp = np.linspace(0, 1, n, dtype="float32")
        a[:n] *= ramp
        a[-n:] *= ramp[::-1]
    return a.astype("float32")


def _multi(text: str, lang: str, voice: str, speed: float = 1.0) -> bytes:
    url = get_settings().tts_multi_url
    if not url:
        raise tts.TTSUnavailable("Suara Indonesia dan Inggris di server belum dipasang")
    if text[-1] not in ".!?,:;":
        text += ","  # tanpa tanda akhir, model memotong suku kata terakhir
    timeout = get_settings().tts_timeout_seconds
    if not _multi_lock.acquire(timeout=timeout * 2):
        raise tts.TTSUnavailable("Mesin suara sedang sibuk")
    try:
        r = httpx.post(f"{url.rstrip('/')}/v1/tts", timeout=timeout * 2, json={
            "text": text, "voice": MULTI_VOICE[voice], "lang": lang, "speed": round(speed * PACE.get(lang, 1.0), 2), "steps": 10, "response_format": "wav"})
        r.raise_for_status()
        return r.content
    except httpx.HTTPError as e:
        log.warning("speech: Supertonic gagal: %s", e)
        raise tts.TTSUnavailable("Mesin suara server tidak bisa dihubungi") from e
    finally:
        _multi_lock.release()


def pieces(text: str, lang: str, voice: str = "male", speed: float = 1.0, level: str | None = None) -> list[np.ndarray]:
    """Potongan suara satu ucapan dari mesin suara server, beserta jeda sesudahnya."""
    out: list[np.ndarray] = []
    for t, is_ja, gap in parts(text, lang):  # type: ignore[arg-type]
        a = _tidy(_decode(tts.synthesize(t, voice=voice, speed=speed, level=level) if is_ja else _multi(t, lang, voice, speed)))  # type: ignore[arg-type]
        if len(a):
            out += [a, np.zeros(int(RATE * gap / speed), dtype="float32")]
    return out


def compose(text: str, lang: Lang, voice: str = "male", retries: int = 3) -> bytes:
    """Sintesis semua potongan dan sambung menjadi satu MP3."""
    chunks: list[np.ndarray] = []
    if voice.startswith(clone_voice.PREFIX):
        chunks.append(_tidy(_decode(clone_voice.say(voice.removeprefix(clone_voice.PREFIX), text, lang, retries=retries)[0])))
    else:
        chunks = pieces(text, lang, voice)
    if not chunks:
        raise ValueError("teks kosong")
    buf = io.BytesIO()
    sf.write(buf, np.concatenate([np.zeros(int(RATE * 0.05), dtype="float32"), *chunks]), RATE, format="MP3", subtype="MPEG_LAYER_III")
    return buf.getvalue()


def key_of(text: str, lang: str, voice: str) -> str:
    version = VERSION if voice.startswith(clone_voice.PREFIX) else SERVER_VERSION
    h = hashlib.sha256(f"{version}|{lang}|{voice}|{' '.join(text.split())}".encode()).hexdigest()
    return f"tts/{version}/{h[:2]}/{h}.mp3"


def _stored(key: str) -> bytes | None:
    with _guard:
        if key in _mem:
            _mem.move_to_end(key)
            return _mem[key]
    try:
        data = storage.get_storage().get(key)
    except Exception:  # noqa: BLE001 - belum ada, atau penyimpanan mati: buat dari mesin suara
        return None
    _remember(key, data)
    return data


def exists(text: str, lang: str, voice: str = "male") -> bool:
    """Audio untuk ucapan ini sudah tersimpan (tanpa mengunduhnya)."""
    key = key_of(text[:MAX_CHARS], lang, voice)
    if key in _known:
        return True
    try:
        storage.get_storage().head(key)
    except Exception:  # noqa: BLE001 - belum dibuat
        return False
    _known.add(key)
    return True


def _remember(key: str, data: bytes) -> None:
    with _guard:
        _mem[key] = data
        while len(_mem) > _MEM_MAX:
            _mem.popitem(last=False)


def render(text: str, lang: Lang, voice: str = "male", *, keep: bool = True, retries: int = 3) -> bytes:
    """MP3 satu adegan: dari penyimpanan, atau dibuat sekarang (dua permintaan sama hanya dikerjakan sekali).
    keep=False untuk jawaban chat: hanya di memori, tidak memenuhi penyimpanan."""
    text = text[:MAX_CHARS]
    key = key_of(text, lang, voice)
    hit = _stored(key)
    if hit:
        return hit
    with _guard:
        lock = _locks.setdefault(key, threading.Lock())
    with lock:
        try:
            hit = _stored(key)
            if hit:
                return hit
            data = compose(text, lang, voice, **({"retries": retries} if voice.startswith(clone_voice.PREFIX) else {}))
            _remember(key, data)
            if not keep:
                return data
            try:
                storage.get_storage().put_at(key, data, "audio/mpeg")
            except Exception as e:  # noqa: BLE001 - tanpa penyimpanan pun suara tetap diputar
                log.warning("speech: audio tidak tersimpan: %s", e)
            return data
        finally:
            with _guard:
                _locks.pop(key, None)


def sentence(text: str, voice: tts.Voice, speed: float = 1.0, level: str | None = None, *, keep: bool = True) -> tuple[bytes, str]:
    """(suara, jenis berkas) satu kalimat Jepang di kelas, dibuat sekali lalu disimpan untuk semua siswa.
    keep=False untuk jawaban chat: tidak memenuhi penyimpanan."""
    if not keep:
        return tts.synthesize(text, voice=voice, speed=speed, level=level), "audio/wav"
    text = " ".join(text.split())
    raw = f"{SERVER_VERSION}|{voice}|{tts.speed_scale(voice, speed, level)}|{text}"
    h = hashlib.sha256(raw.encode()).hexdigest()
    key = f"tts/{SERVER_VERSION}/kalimat/{h[:2]}/{h}.mp3"
    hit = _stored(key)
    if hit:
        return hit, "audio/mpeg"
    a, rate = sf.read(io.BytesIO(tts.synthesize(text, voice=voice, speed=speed, level=level)), dtype="float32")
    buf = io.BytesIO()
    sf.write(buf, a, rate, format="MP3", subtype="MPEG_LAYER_III")
    data = buf.getvalue()
    _remember(key, data)
    try:
        storage.get_storage().put_at(key, data, "audio/mpeg")
    except Exception as e:  # noqa: BLE001 - tanpa penyimpanan pun suara tetap diputar
        log.warning("speech: kalimat tidak tersimpan: %s", e)
    return data, "audio/mpeg"


def narrator() -> str:
    """Suara pembahasan: suara resmi yang dinyalakan admin (docs/85), atau suara laki-laki di server."""
    v = clone_voice.official()
    return f"{clone_voice.PREFIX}{v}" if v else "male"


def narrate(text: str, lang: Lang, voice: str | None = None, *, retries: int = 0) -> tuple[bytes, str]:
    """(suara, suara yang dipakai). Bila HeyGen gagal atau saldonya habis, pelajaran tetap bersuara dengan suara server."""
    v = voice or narrator()
    if v.startswith(clone_voice.PREFIX):
        try:
            return render(text, lang, v, retries=retries), v
        except (heygen.HeyGenError, ValueError) as e:
            log.warning("speech: suara resmi gagal, memakai suara server: %s", e)
            v = "male"
    return render(text, lang, v), v


# ------------------------------------------------------------------ siapkan lebih awal

_jobs: queue.PriorityQueue[tuple[int, int, str, str, str]] = queue.PriorityQueue()
_seq = itertools.count()
_worker: threading.Thread | None = None


def _run() -> None:
    while True:
        _, _, text, lang, voice = _jobs.get()
        try:
            if not exists(text, lang, voice):
                render(text, lang, voice)  # type: ignore[arg-type]
        except Exception as e:  # noqa: BLE001 - dicoba lagi saat diputar
            log.warning("speech: persiapan suara gagal: %s", e)
        finally:
            _jobs.task_done()


def lines(scenes: list[dict]) -> list[tuple[str, str]]:
    """Semua ucapan (teks, bahasa) yang butuh audio. Opening dan penutup hanya berbahasa Jepang."""
    out = []
    for lang in ("ja", "id", "en"):
        if lang != "ja" and not multi_enabled():
            continue
        out += [(s["say"][lang], lang) for s in scenes
                if s["say"].get(lang) and (lang == "ja" or s["kind"] not in ("opening", "closing"))]
    return out


def progress(scenes: list[dict]) -> dict:
    """Berapa audio yang sudah siap, untuk status di Add Material. working = mesin masih mengerjakan antrean."""
    todo, voice = lines(scenes) if tts.enabled() else [], narrator()
    return {"ready": sum(exists(t, lang, voice) for t, lang in todo), "total": len(todo), "working": _jobs.unfinished_tasks > 0}


def prepare(scenes: list[dict], *, urgent: bool = False) -> None:
    """Antrekan suara semua adegan (tiga bahasa, suara default) di latar belakang. Yang sudah ada dilewati.
    urgent = narasi yang baru disimpan admin, dikerjakan sebelum naskah lain yang sedang mengantre."""
    global _worker
    if not tts.enabled():
        return
    with _guard:
        if _worker is None or not _worker.is_alive():
            _worker = threading.Thread(target=_run, name="speech-prepare", daemon=True)
            _worker.start()
    voice = narrator()
    if voice != "male" and not urgent:
        return  # suara resmi memakai saldo, jadi naskah yang belum disetujui baru dibuatkan suara saat didengarkan
    for text, lang in lines(scenes):
        if not exists(text, lang, voice):
            _jobs.put((0 if urgent else 1, next(_seq), text, lang, voice))


def seconds(text: str, lang: str) -> float:
    """Perkiraan lama ucapan (diukur dari suara server 2026-12-22), untuk menampilkan dan membatasi durasi."""
    ja = len(re.findall(f"[{_JA_CH}]", text))
    words = len(re.findall(r"[A-Za-zÀ-ÿ0-9]+", text))
    return ja / 5.4 + (0 if lang == "ja" else words / (2.0 if lang == "id" else 2.6))

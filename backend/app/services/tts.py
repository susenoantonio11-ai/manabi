"""Suara マナビ先生 dari server (Kelas Virtual): mesin TTS Jepang VOICEVOX yang jalan di VPS.

Browser memutar WAV hasil sintesis lewat Web Audio, sehingga mulut avatar bisa digerakkan oleh
keras-pelannya suara yang benar-benar diputar (suara bawaan browser tidak bisa dianalisis).

Lisensi: VOICEVOX ENGINE (LGPL v3) dipakai apa adanya sebagai container terpisah. Setiap suara punya
syarat sendiri, keduanya membolehkan pemakaian komersial dan non-komersial dengan kredit
"VOICEVOX:<nama>" (dibaca dari /speaker_info engine, 2026-12-28). Kreditnya ditulis di /sources#suara.
"""
from __future__ import annotations

import hashlib
import logging
import threading
import time
import unicodedata
from collections import OrderedDict
from typing import Literal

import httpx

from app.core.config import get_settings
from app.services import ja_speech

log = logging.getLogger(__name__)

Voice = Literal["male", "female"]
MAX_TEXT = 300

# Dua suara tetap MANABI (docs/185): laki-laki yang sudah ada di server dipertahankan, perempuan dipilih user 2026-12-28.
# Keduanya boleh komersial dengan kredit, tanpa izin tambahan.
# Style id dicari dari /speakers berdasarkan nama, angka di sini hanya cadangan bila daftar gagal dibaca.
# natural = mora per detik tanpa jeda pada speedScale 1, diukur dari enam kalimat (selisih antar kalimat 2 sampai 4 persen).
VOICES: dict[str, dict] = {
    "male": {"name": "玄野武宏", "style": "ノーマル", "fallback_id": 11, "natural": 9.45, "intonation": 1.15},
    "female": {"name": "四国めたん", "style": "ノーマル", "fallback_id": 2, "natural": 8.09, "intonation": 1.1},
}

# SATU-SATUNYA tabel kecepatan bicara, dalam mora per detik tanpa jeda (docs/185). Jarak antar level mengikuti audio
# 公式問題集 yang diukur peneliti (JSiSE 2023 D4-3: N5 5,05, N4 5,59, N3 6,15, N2 6,76, N1 7,07 termasuk jeda), dengan
# N4 = 7,2 dari audio contoh A2 milik user. JFT 8,1 dipilih user sendiri (2026-12-28).
Level = Literal["5", "4", "3", "2", "1", "jft"]
# "narasi" = kecepatan suara Pembahasan dan sulih suara sejak docs/61, supaya audio yang sudah tersimpan tetap sama.
PACE: dict[str, float] = {"5": 6.5, "4": 7.2, "3": 7.9, "2": 8.7, "1": 9.1, "jft": 8.1, "narasi": 9.07}
PACE_DEFAULT = PACE["3"]  # penjelasan dan kata yang tidak terikat satu level

_CACHE_MAX = 160                     # ~50 MB WAV (24 kHz mono) per proses backend
_cache: OrderedDict[str, bytes] = OrderedDict()
_cache_lock = threading.Lock()
_ids: dict[str, int] = {}
_ids_lock = threading.Lock()
_sem: threading.BoundedSemaphore | None = None
_terms_at = 0.0
TERMS_EVERY = 1800  # container suara bisa diganti kapan saja, jadi kamus diperiksa ulang berkala


class TTSUnavailable(RuntimeError):
    pass


def credit(voice: Voice) -> str:
    return f"VOICEVOX:{VOICES[voice]['name']}"


def enabled() -> bool:
    return bool(get_settings().tts_url)


def _base() -> str:
    url = get_settings().tts_url
    if not url:
        raise TTSUnavailable("Mesin suara server belum dipasang")
    return url.rstrip("/")


def _semaphore() -> threading.BoundedSemaphore:
    global _sem
    if _sem is None:
        _sem = threading.BoundedSemaphore(max(1, get_settings().tts_max_concurrency))
    return _sem


def _style_id(client: httpx.Client, voice: Voice) -> int:
    with _ids_lock:
        if voice in _ids:
            return _ids[voice]
    want = VOICES[voice]
    sid = want["fallback_id"]
    try:
        r = client.get(f"{_base()}/speakers")
        r.raise_for_status()
        for sp in r.json():
            if sp.get("name") == want["name"]:
                for st in sp.get("styles", []):
                    if st.get("name") == want["style"]:
                        sid = int(st["id"])
                break
    except (httpx.HTTPError, ValueError, KeyError) as e:
        log.warning("tts: daftar speaker gagal dibaca (%s), pakai id cadangan", e)
        return sid
    with _ids_lock:
        _ids[voice] = sid
    return sid


def _ensure_terms(client: httpx.Client) -> None:
    """Daftarkan istilah tata bahasa ke kamus mesin suara (sekali per container). Gagal = tetap bersuara."""
    global _terms_at
    if time.monotonic() - _terms_at < TERMS_EVERY and _terms_at:
        return
    _terms_at = time.monotonic()
    try:
        r = client.get(f"{_base()}/user_dict")
        r.raise_for_status()
        have = {w.get("surface") for w in r.json().values()}
        for surface, pron, accent in ja_speech.TERMS:
            # Mesin menyimpan tulisan dalam huruf lebar penuh
            if surface in have or unicodedata.normalize("NFKC", surface) in {unicodedata.normalize("NFKC", h or "") for h in have}:
                continue
            client.post(f"{_base()}/user_dict_word", params={"surface": surface, "pronunciation": pron, "accent_type": accent,
                                                             "word_type": "COMMON_NOUN", "priority": 9}).raise_for_status()
    except (httpx.HTTPError, ValueError, AttributeError) as e:
        log.warning("tts: kamus istilah gagal didaftarkan (%s)", e)


def status() -> dict:
    if not enabled():
        return {"available": False, "reason": "not_configured"}
    try:
        with httpx.Client(timeout=4.0) as c:
            r = c.get(f"{_base()}/version")
            r.raise_for_status()
            version = r.json()
    except (httpx.HTTPError, ValueError) as e:
        log.warning("tts: engine tidak bisa dihubungi: %s", e)
        return {"available": False, "reason": "unreachable"}
    return {
        "available": True,
        "engine": f"VOICEVOX ENGINE {version}",
        "voices": [{"id": v, "name": VOICES[v]["name"], "credit": credit(v)} for v in ("male", "female")],
        "default_voice": "male",
    }


def _keep_pauses(before: list[dict], after: list[dict]) -> list[dict]:
    """/mora_data menghitung ulang panjang jeda. Jeda pendek sebelum tanda kutip dikembalikan."""
    for a, b in zip(before, after, strict=False):
        if a.get("pause_mora") and b.get("pause_mora"):
            b["pause_mora"]["vowel_length"] = min(a["pause_mora"]["vowel_length"], b["pause_mora"]["vowel_length"])
    return after


def speed_scale(voice: Voice, speed: float = 1.0, level: str | None = None) -> float:
    """speedScale mesin supaya kedua suara sama cepatnya. speed = pilihan siswa di atas kecepatan levelnya."""
    return round(PACE.get(level or "", PACE_DEFAULT) * speed / VOICES[voice]["natural"], 3)


def synthesize(text: str, voice: Voice = "male", speed: float = 1.0, level: str | None = None) -> bytes:
    """WAV 24 kHz mono. Kalimat yang sama diambil dari cache (tanpa sintesis ulang)."""
    text = " ".join(text.split())[:MAX_TEXT]
    if not text:
        raise ValueError("teks kosong")
    scale = speed_scale(voice, min(1.5, max(0.6, speed)), level)
    key = hashlib.sha256(f"{voice}|{scale}|{text}".encode()).hexdigest()
    with _cache_lock:
        hit = _cache.get(key)
        if hit is not None:
            _cache.move_to_end(key)
            return hit
    s = get_settings()
    sem = _semaphore()
    if not sem.acquire(timeout=s.tts_timeout_seconds):
        raise TTSUnavailable("Mesin suara sedang sibuk")
    try:
        with httpx.Client(timeout=s.tts_timeout_seconds) as c:
            sid = _style_id(c, voice)
            _ensure_terms(c)
            spoken = ja_speech.readable(text)
            q = c.post(f"{_base()}/audio_query", params={"text": spoken, "speaker": sid})
            q.raise_for_status()
            query = q.json()
            if ja_speech.smooth(spoken, query):
                m = c.post(f"{_base()}/mora_data", params={"speaker": sid}, json=query["accent_phrases"])
                if m.is_success:
                    query["accent_phrases"] = _keep_pauses(query["accent_phrases"], m.json())
            query["speedScale"] = scale
            query["intonationScale"] = VOICES[voice]["intonation"]
            query["prePhonemeLength"] = 0.06
            query["postPhonemeLength"] = 0.08
            # Sedikit di bawah penuh agar tidak pecah di speaker laptop (keluhan user 2026-12-21)
            query["volumeScale"] = 0.9
            query["outputSamplingRate"] = 24000
            query["outputStereo"] = False
            w = c.post(f"{_base()}/synthesis", params={"speaker": sid}, json=query)
            w.raise_for_status()
            wav = w.content
    except httpx.HTTPError as e:
        log.warning("tts: sintesis gagal: %s", e)
        raise TTSUnavailable("Mesin suara server tidak bisa dihubungi") from e
    finally:
        sem.release()
    if not wav.startswith(b"RIFF"):
        raise TTSUnavailable("Mesin suara mengembalikan data yang bukan audio")
    with _cache_lock:
        _cache[key] = wav
        while len(_cache) > _CACHE_MAX:
            _cache.popitem(last=False)
    return wav

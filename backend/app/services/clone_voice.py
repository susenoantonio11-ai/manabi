"""Suara klon milik MANABI di akun HeyGen (docs/82 dan docs/85): membuat ucapan, menyimpannya, dan suara resmi yang dipilih admin.

Setiap ucapan baru memakai sedikit saldo, jadi yang sudah pernah dibuat selalu diambil dari penyimpanan."""
import hashlib
import io
import json
import logging
import re
import tempfile
import time
import uuid
from pathlib import Path

from app.services import heygen
from app.services.storage import StorageError, get_storage

log = logging.getLogger("app.clone_voice")
CLONE = "klon1"            # naikkan bila cara membuat suara klon berubah
CREDIT = "HeyGen Voice"    # nama mesin yang disebut di halaman
SETTING = "official_voice"
PREFIX = "klon:"
SAME = "#eleven"           # akhiran Voice ID: mesin yang sama dengan video HeyGen milik user (docs/90)
CREDIT_SAME = "ElevenLabs lewat HeyGen"
WAIT, POLL = 900.0, 4.0    # detik menunggu satu potongan, dan jeda antar pertanyaan
_seen: tuple[float, str | None] | None = None


def official() -> str | None:
    """Voice ID suara resmi yang dinyalakan admin, kosong = suara server MANABI. Diingat sebentar supaya tidak membebani database."""
    global _seen
    if _seen and time.monotonic() - _seen[0] < 20:
        return _seen[1]
    from app.db.session import SessionLocal
    from app.models import SiteSetting
    try:
        with SessionLocal() as db:
            row = db.get(SiteSetting, SETTING)
            value = row.value if row and heygen.configured() else None
    except Exception as e:  # noqa: BLE001 - suara server tetap jalan walau pengaturannya tidak terbaca
        log.warning("Suara resmi tidak terbaca: %s", type(e).__name__)
        value = None
    _seen = (time.monotonic(), value)
    return value


def forget() -> None:
    global _seen
    _seen = None


def clone_text(text: str) -> str:
    """Tanda yang hanya untuk papan tidak ikut dibacakan."""
    return " ".join(re.sub(r"[〜～]", "", text).split())


_TAG = re.compile(r"\[[a-z ,-]+\]\s*")  # tag nada tidak dihitung sebagai tulisan Latin


def _clone_lang(text: str) -> str | None:
    """Kalimat campuran dibiarkan dikenali HeyGen, supaya bagian Jepangnya tidak dibaca dengan aturan bahasa lain."""
    return None if re.search(r"[A-Za-zÀ-ÿ]", text) else "ja"


def say(voice: str, text: str, lang: str, engine: str | None = None, retries: int = 3) -> tuple[bytes, str]:
    """(suara, mesin yang dipakai). Yang sudah pernah dibuat diambil dari penyimpanan, tidak dibayar lagi.
    engine kosong = potongan pertama. Setelah itu mesinnya tetap, supaya suaranya tidak berganti di tengah video."""
    words = clone_text(text)
    bare = _TAG.sub("", words)
    hint = _clone_lang(bare) or (None if re.search(r"[\u3040-\u30ff\u3400-\u9fff]", bare) else lang)
    st = get_storage()
    h = hashlib.sha256(json.dumps([CLONE, voice, hint, words], ensure_ascii=False).encode()).hexdigest()
    keys = {e: f"tts/{CLONE}/{e}/{h[:2]}/{h}.audio" for e in heygen.ENGINES if engine in (None, e)}
    for e, key in keys.items():
        try:
            return st.get(key), e
        except StorageError:  # belum pernah dibuat
            continue
    use, n = engine or heygen.ENGINES[0], 0
    while True:
        try:
            data = heygen.speak(voice, words if use == heygen.ENGINES[0] else bare, hint, use)  # mesin lama tidak mengenal tag
            break
        except heygen.HeyGenError as e:
            if e.status == 400 and hint is None:  # bahasanya tidak dikenali
                hint = lang
            elif e.status == 400 and engine is None and use == heygen.ENGINES[0]:  # klon lama, ditolak mesin yang sekarang
                use = heygen.ENGINES[1]
            elif e.temporary and n < retries:
                n += 1
                time.sleep(max(e.wait, 5.0 * n))
            else:
                raise
    try:
        st.put_at(keys[use], data, "application/octet-stream")
    except StorageError as e:
        log.warning("Suara klon tidak tersimpan: %s", e)
    return data, use


def _sound_of(video: Path) -> bytes:
    """Jalur suara sebuah video sebagai WAV mono."""
    import av
    import numpy as np
    import soundfile as sf
    with av.open(str(video)) as f:
        if not f.streams.audio:
            raise heygen.HeyGenError("Hasil dari HeyGen tidak memuat suara")
        rate = f.streams.audio[0].codec_context.sample_rate
        turn = av.AudioResampler(format="s16", layout="mono", rate=rate)
        parts = [r.to_ndarray().reshape(-1) for frame in f.decode(audio=0) for r in turn.resample(frame)]
        parts += [r.to_ndarray().reshape(-1) for r in turn.resample(None)]
    if not parts:
        raise heygen.HeyGenError("Hasil dari HeyGen tidak memuat suara")
    buf = io.BytesIO()
    sf.write(buf, np.concatenate(parts), rate, format="WAV", subtype="PCM_16")
    return buf.getvalue()


def _patient(call, end: float):
    """Gangguan sementara dicoba lagi dengan kiriman yang sama, jadi tidak ditagih dua kali."""
    n = 0
    while True:
        try:
            return call()
        except heygen.HeyGenError as e:
            n += 1
            if not e.temporary or time.monotonic() > end:
                raise
            time.sleep(max(e.wait, min(30.0, 5.0 * n)))


def say_same(voice: str, text: str) -> bytes:
    """Ucapan yang sama dengan video HeyGen milik user. Setiap potongan dibayar sekali, dan pekerjaan yang terputus dilanjutkan:
    nomor kirimannya dicatat sebelum dikirim. Baris kosong antar bagian dipertahankan seperti naskah di HeyGen."""
    words = "\n\n".join(clone_text(p) for p in text.split("\n\n"))
    st = get_storage()
    h = hashlib.sha256(json.dumps([voice, heygen.ELEVEN, words], ensure_ascii=False, sort_keys=True).encode()).hexdigest()
    key, note = (f"tts/klon-video/{h[:2]}/{h}.{end}" for end in ("wav", "json"))
    try:
        return st.get(key)
    except StorageError:  # belum pernah dibuat
        pass
    try:
        job = json.loads(st.get(note))
    except (StorageError, ValueError):
        job = None
    if not job or time.time() - job["at"] > 20 * 3600:  # HeyGen mengingat nomor kiriman 24 jam
        job = {"nonce": uuid.uuid4().hex, "at": time.time()}
        st.put_at(note, json.dumps(job).encode(), "application/json")
    end = time.monotonic() + WAIT
    try:
        vid = _patient(lambda: heygen.speak_video(voice, words, f"suara-{job['nonce']}"), end)
        while (got := _patient(lambda: heygen.get_video(vid), end)).status != "completed" or not got.url:
            if got.status == "failed":
                raise heygen.HeyGenError(f"HeyGen gagal membuat suara ini: {(got.message or 'tanpa keterangan').rstrip('. ')}", status=400)
            if time.monotonic() > end:
                raise heygen.HeyGenError("HeyGen belum selesai membuat suara ini. Tekan lagi beberapa menit lagi, yang sudah dikirim tidak dibayar lagi")
            time.sleep(POLL)
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "suara.mp4"
            heygen.download(got.url, path, 200 * 1024 * 1024, total=240)
            data = _sound_of(path)
    except heygen.HeyGenError as e:
        if e.status and not e.temporary:  # ditolak, jadi percobaan berikutnya adalah kiriman baru
            st.delete(note)
        raise
    st.put_at(key, data, "audio/wav")
    st.delete(note)
    return data

"""Suara klon milik MANABI di akun HeyGen (docs/82 dan docs/85): membuat ucapan, menyimpannya, dan suara resmi yang dipilih admin.

Setiap ucapan baru memakai sedikit saldo, jadi yang sudah pernah dibuat selalu diambil dari penyimpanan."""
import hashlib
import json
import logging
import re
import time

from app.services import heygen
from app.services.storage import StorageError, get_storage

log = logging.getLogger("app.clone_voice")
CLONE = "klon1"            # naikkan bila cara membuat suara klon berubah
CREDIT = "HeyGen Voice"    # nama mesin yang disebut di halaman
SETTING = "official_voice"
PREFIX = "klon:"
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


_TAG = re.compile(r"\[[a-z ]+\]\s*")  # tag nada tidak dihitung sebagai tulisan Latin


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

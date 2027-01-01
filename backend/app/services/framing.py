"""Sensei terekam seluruh badan atau setengah badan (docs/238), dibaca sekali dari hasil olahan dan disimpan di `framing`.

Halaman siswa memilih ruangnya dari sini: seluruh badan = ruang terang, setengah badan = papan tulis lama. Tanpa ini browser baru
tahu setelah videonya dimuat, sehingga papan lama sempat tampil dulu. Ukurannya sama dengan bodyBox dan sleeveShift di
frontend/src/components/class/video-figure.tsx, keduanya harus diubah bersama."""
import logging
import tempfile
from pathlib import Path

import numpy as np
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import ExplainerVideo
from app.services import background_fill
from app.services.storage import StorageError, get_storage

log = logging.getLogger("app.framing")
FULL_ASPECT = 0.62                    # lebar : tinggi badan yang terlihat
SLEEVES = (570 / 960, 515 / 960, 493 / 960)  # MANABI_SENSEI_SLEEVES: perbandingan bingkai, tinggi bahu kiri dan kanan
LOOK_AT = 12                          # Sensei bisa baru muncul beberapa saat setelah video mulai: satu bingkai per setengah detik


def _bust_sleeves(img: np.ndarray, mask: np.ndarray, ratio: float) -> bool:
    """Rekaman tegak lama yang memotong bahu Sensei di tepi gambar. Gambar dan topeng 60 x 100."""
    if abs(ratio / SLEEVES[0] - 1) > 0.04:
        return False
    for x, shoulder in ((6, SLEEVES[1]), (54, SLEEVES[2])):
        below = np.flatnonzero(mask[30:, x] >= 128)
        y = (30 + int(below[0]) if below.size else 100) / 100
        navy = sum(1 for r in (57, 60, 62, 75, 90) if int(img[r, x].sum()) < 240 and img[r, x, 2] >= img[r, x, 0] and mask[r, x] > 128)
        if navy < 2 or abs(y - shoulder) >= 0.05:
            return False
    return True


def judge(frame, width: int, height: int) -> str | None:
    """Satu bingkai hasil olahan: gambar di separuh atas, topeng di separuh bawah. None = badannya belum terlihat."""
    small = frame.reformat(width=60, height=200, format="rgb24", interpolation="AREA").to_ndarray()
    if _bust_sleeves(small[:100], small[100:, :, 1], width / height):
        return "bust"
    on = frame.reformat(width=120, height=960, format="rgb24", interpolation="AREA").to_ndarray()[480:, :, 1] > 128
    rows, cols = on.sum(axis=1), on.sum(axis=0)
    tops, lasts, sides = np.flatnonzero(rows > 120 * 0.04), np.flatnonzero(rows > 120 * 0.2), np.flatnonzero(cols > 480 * 0.02)
    if not tops.size or not lasts.size or not sides.size or lasts[-1] - tops[0] < 480 * 0.3:
        return None
    aspect = ((sides[-1] + 1 - sides[0]) / 120 * width) / ((lasts[-1] - tops[0]) / 480 * height)
    return "full" if aspect < FULL_ASPECT else "bust"


def read(src: Path, width: int, height: int) -> str:
    import av
    with av.open(str(src)) as f:
        at = 0.0
        for frame in f.decode(video=0):
            if (frame.time or 0) + 1e-6 < at:
                continue
            if found := judge(frame, width, height):
                return found
            at += 0.5
            if at > LOOK_AT / 2:
                break
    return "unknown"


def step(db: Session) -> bool:
    """Semua video yang belum dibaca. Gagal membuka berkasnya = unknown, supaya tidak diulang terus."""
    V = ExplainerVideo
    todo = db.execute(select(V.id, V.video_key, V.storage_backend, V.width, V.height).where(
        V.keyed, V.framing.is_(None), V.video_key.is_not(None), V.width.is_not(None), V.height.is_not(None))
        .order_by(V.status != "approved", V.created_at.desc())).all()
    db.commit()
    for vid, key, backend, width, height in todo:
        with tempfile.TemporaryDirectory() as tmp:
            try:
                found = read(get_storage(backend).download_to(key, Path(tmp) / "v.mp4"), width, height)
            except StorageError as e:
                log.warning("Video %s belum bisa dibaca: %s", vid, type(e).__name__)
                continue
            except Exception as e:  # noqa: BLE001 - satu berkas rusak tidak boleh menghentikan yang lain
                log.warning("Ukuran badan di video %s tidak terbaca: %s", vid, type(e).__name__)
                found = "unknown"
        db.execute(update(V).where(V.id == vid, V.video_key == key).values(framing=found, updated_at=V.updated_at))
        db.commit()
    return False


def run() -> None:
    background_fill.loop("explainer.framing", lambda _: True, step)

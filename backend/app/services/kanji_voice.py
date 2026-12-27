"""Suara di Kanji Flashcard (docs/172): hanya bacaan Jepang yang tertulis di kartu, dibacakan suara server (VOICEVOX).

Dibuat sekali per kanji lalu disimpan untuk semua siswa (`speech.render`)."""
from __future__ import annotations

import threading

from app.services import speech, tts

SHOWN = 3  # sama dengan yang tampil di kartu (readingsOf di flashcard-deck.tsx)
# Yang belum tersimpan dibuat paling banyak sekian sekaligus. Sisanya langsung ditolak dan dicoba lagi oleh browser, supaya
# antrean suara tidak menghabiskan thread server dan menahan halaman lain (ditemukan saat uji enam siswa bersamaan).
_making = threading.BoundedSemaphore(6)
_KATA = {i: i + 0x60 for i in range(ord("ぁ"), ord("ゖ") + 1)}
_HIRA = {v: k for k, v in _KATA.items()}


def _shown(readings: list[str] | None) -> list[str]:
    """Tanpa titik okurigana. Bacaan yang hanya untuk awalan atau akhiran dilewati selama ada yang lain."""
    whole = [r for r in readings or [] if "-" not in r] or readings or []
    return list(dict.fromkeys(r.replace(".", "").replace("-", "") for r in whole))[:SHOWN]


def _spelled(r: str) -> str:
    """Tulisan untuk mesin suara. Mesinnya membaca は sebagai partikel (母 はは menjadi "wawa"), begitu juga ヘ dalam katakana
    (壁 ヘキ menjadi "eki"). Diperiksa pada semua kanji di Kanji Library dengan VOICEVOX 0.26.2."""
    if "は" in r or r in ("へ", "とぶらう"):
        return r.translate(_KATA)
    if "ヘ" in r or r == "シュツ":
        return r.translate(_HIRA)
    return r.replace("ヂュ", "ジュ")


def text_of(kunyomi: list[str] | None, onyomi: list[str] | None) -> str:
    """Kun dulu, lalu on, sama dengan urutan di kartu."""
    return "、".join(_spelled(r) for r in [*_shown(kunyomi), *_shown(onyomi)])


def audio(text: str) -> bytes:
    if speech.exists(text, "ja"):
        return speech.render(text, "ja")
    if not _making.acquire(blocking=False):
        raise tts.TTSUnavailable("Mesin suara sedang sibuk")
    try:
        return speech.render(text, "ja")
    finally:
        _making.release()

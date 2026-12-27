"""Bacaan satu kosakata dalam tulisan yang dibaca benar oleh mesin suara (docs/171).

Yang dikirim bacaannya, bukan kanjinya, karena mesin membaca 371 dari 8.031 kata di daftar level dengan bacaan lain
(九 く menjadi "kyuu", 方 かた menjadi "hou"). Diperiksa pada semua kata itu dengan VOICEVOX 0.26.2."""
import re

_KATA = {i: i + 0x60 for i in range(ord("ぁ"), ord("ゖ") + 1)}
_KANJI = re.compile(r"[㐀-鿿々]")
# は dibaca sebagai partikel (母 はは menjadi "wawa") kecuali ditulis katakana. Dua kata ini justru benar dalam hiragana.
_KEEP = {"はつか", "はいりょ"}
_AS_KATA = {"つかう", "あらう", "さつ", "おうじょ", "へいこう"}
_FIX = {"へいれつ": "へえれつ"}


def plain(text: str) -> str:
    """Tanpa keterangan dalam kurung dan tanda ～, yang hanya untuk dibaca mata."""
    return re.sub(r"[(（].*?[)）]|[～〜\s]", "", text)


def spoken(term: str, reading: str) -> str:
    # Beberapa kata kana punya kanji di kolom bacaannya (いただく 頂く)
    r = plain(term if not reading or _KANJI.search(reading) else reading)
    if r in _FIX:
        return _FIX[r]
    return r.translate(_KATA) if r in _AS_KATA or ("は" in r and r not in _KEEP) else r

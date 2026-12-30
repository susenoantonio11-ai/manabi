"""Naskah audio 聴解 yang tertulis di dalam penjelasan (docs/210).

Paket simulasi dari ZIP menaruh naskahnya di akhir penjelasan, sesudah baris "Naskah audio:". Datanya tidak diubah: saat dibaca,
naskahnya dipisahkan supaya tampil sebagai naskah (hiragana, arti, kata kunci), dan penjelasannya tetap penjelasan."""
import re

_MARK = re.compile(r"(?:\A|\n)[ \t]*Naskah audio[ \t]*[:：][ \t]*(?:\n|\Z)")


def split(text: str | None) -> tuple[str, str]:
    """(penjelasan, naskah). Tanpa tanda "Naskah audio:" di barisnya sendiri = seluruhnya penjelasan."""
    text = (text or "").replace("\r\n", "\n")
    m = _MARK.search(text)
    if not m or not text[m.end():].strip():
        return text, ""
    return text[:m.start()].strip(), text[m.end():].strip()


def heard(listening: bool, passage: str | None, why: str | None) -> tuple[str | None, str | None]:
    """(naskah, penjelasan) satu soal. Naskah yang tersimpan sendiri selalu didahulukan."""
    if not listening or (passage or "").strip():
        return passage, why
    rest, script = split(why)
    return (script, rest or None) if script else (passage, why)

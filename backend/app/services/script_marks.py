"""Tag di dalam naskah video Sensei (docs/86): nada, gestur, dan jeda, ditulis di dalam kurung siku seperti di HeyGen.

    [warm] [open arms] 皆さん、こんにちは！ [pause 0.5s]

Naskah disimpan dua kali: `text` tanpa tag untuk papan dan pencocokan ucapan, `rich` dengan tag untuk membuat suara dan gerakan.
Nada dibaca mesin suara HeyGen. Gestur menjadi arahan gerak untuk avatar HeyGen. Jeda dipasang MANABI, jadi tepat dan berlaku
untuk semua suara. Hanya tag di daftar ini yang dikenali, supaya tombol yang tidak berpengaruh tidak pernah ada."""
import re

TONES = ("warm", "happy", "excited", "calm", "serious", "surprised", "slowly")
# Arahan untuk motion_prompt HeyGen
GESTURES = {
    "open arms": "opens both arms in welcome",
    "point": "points with one hand toward the board",
    "thumbs up": "gives a thumbs up",
    "ok sign": "makes an OK sign with one hand",
    "fist pump": "does a small encouraging fist pump",
    "peace sign": "makes a peace sign",
}
# Nada kuat (docs/91). ElevenLabs v4 membaca arahan bebas berbahasa Inggris, HeyGen Voice hanya daftar tetapnya dengan awalan "extremely"
STRONG = {
    "warm": "very warm, smiling voice",
    "happy": "very happy, bright smiling voice",
    "excited": "extremely excited, energetic and cheerful",
    "calm": "calm, gentle and reassuring",
    "serious": "serious, firm and confident",
    "surprised": "genuinely amazed and surprised",
    "slowly": "slowly, clearly emphasizing each word",
}
STRONG_HEYGEN = {t: f"extremely {t}" for t in ("warm", "happy", "excited", "surprised")}
PAUSE_MAX = 5.0
_MARK = re.compile(rf"\s*\[(?:({'|'.join(TONES)})|({'|'.join(GESTURES)})|pause (\d(?:\.\d)?)s)\]\s*")
_JA = re.compile(r"[\u3000-\u30ff\u3400-\u9fff\uff00-\uff60]")


def _join(a: str, b: str) -> str:
    """Tag di antara dua kata Jepang tidak meninggalkan spasi."""
    if not a or not b:
        return a + b
    return a + b if _JA.match(a[-1]) and _JA.match(b[0]) else f"{a} {b}"


def split(rich: str) -> list[tuple[str, str]]:
    """[(jenis, isi)] berurutan. Jenis: say | tone | gesture | pause."""
    out, at = [], 0
    for m in _MARK.finditer(rich):
        if said := rich[at:m.start()].strip():
            out.append(("say", said))
        out.append(("tone", m[1]) if m[1] else ("gesture", m[2]) if m[2] else ("pause", str(min(PAUSE_MAX, float(m[3])))))
        at = m.end()
    if said := rich[at:].strip():
        out.append(("say", said))
    return out


def plain(rich: str) -> str:
    text = ""
    for kind, v in split(rich):
        if kind == "say":
            text = _join(text, v)
    return text


def strip(rich: str, *kinds: str) -> str:
    """Hapus tag jenis tertentu, selebihnya tetap."""
    return write([p for p in split(rich) if p[0] not in kinds])


def write(items: list[tuple[str, str]]) -> str:
    out = ""
    for i, (kind, v) in enumerate(items):
        bit = v if kind == "say" else f"[pause {float(v):g}s]" if kind == "pause" else f"[{v}]"
        out = _join(out, bit) if i and kind == "say" == items[i - 1][0] else f"{out} {bit}".strip()
    return out


def direct(text: str, table: dict[str, str]) -> str:
    """Tag nada pendek di naskah menjadi arahan yang dikirim ke mesin suara."""
    return re.sub(rf"\[({'|'.join(TONES)})\]", lambda m: f"[{table.get(m[1], m[1])}]", text)


def respell(text: str, says: list[dict]) -> str:
    """Kata yang salah dibaca diganti cara bacanya, hanya untuk suara. Papan tetap memakai tulisan aslinya."""
    table = {s["word"]: s["say"] for s in says if s["word"] and s["say"]}
    if not table:
        return text
    return re.sub("|".join(re.escape(w) for w in sorted(table, key=len, reverse=True)), lambda m: table[m.group()], text)

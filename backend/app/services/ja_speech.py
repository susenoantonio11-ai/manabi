"""Pelafalan Jepang untuk VOICEVOX: bacaan istilah tata bahasa dan jeda di sekitar tanda kutip.

VOICEVOX membaca 普通形 sebagai "futsuu-katachi", 空所 sebagai "sora-sho", dan memberi jeda penuh di setiap 「」 sehingga
「ものの」をつけます terdengar terputus ("mono no ... o tsukemasu"). Diperiksa lewat /audio_query pada 2026-12-22."""
import re

# Istilah pelajaran yang salah dibaca mesin: (tulisan, bacaan katakana, aksen). Didaftarkan ke kamus VOICEVOX lewat
# /user_dict_word. Nama bentuk ...形 beraksen datar (0).
TERMS: list[tuple[str, str, int]] = [
    *((f"{w}形", f"{r}ケー", 0) for w, r in [
        ("普通", "フツー"), ("丁寧", "テーネー"), ("辞書", "ジショ"), ("意向", "イコー"), ("可能", "カノー"), ("受身", "ウケミ"),
        ("受け身", "ウケミ"), ("使役受身", "シエキウケミ"), ("使役", "シエキ"), ("命令", "メーレー"), ("禁止", "キンシ"),
        ("条件", "ジョーケン"), ("仮定", "カテー"), ("連用", "レンヨー"), ("連体", "レンタイ"), ("否定", "ヒテー"), ("過去", "カコ"),
        ("て", "テ"), ("た", "タ"), ("ない", "ナイ"), ("ます", "マス"), ("ば", "バ"), ("たら", "タラ"), ("ている", "テイル")]),
    ("な形容詞", "ナケーヨーシ", 4), ("ナ形容詞", "ナケーヨーシ", 4), ("い形容詞", "イケーヨーシ", 4), ("イ形容詞", "イケーヨーシ", 4),
    ("空所", "クーショ", 1), ("例文", "レーブン", 0), ("連濁", "レンダク", 0), ("音便", "オンビン", 0),
]
_WORDS = [
    (re.compile(r"[Vv](?=[てたなま辞意普])"), "動詞の"), (re.compile("[なナ]A"), "な形容詞"), (re.compile("[いイ]A"), "い形容詞"),
    (re.compile(r"(?<=[てたいすばら])」形"), "形"),
    (re.compile(r"(?<![A-Za-z])JFT(?![A-Za-z])"), "ジェーエフティー"), (re.compile(r"(?<![A-Za-z])JLPT(?![A-Za-z])"), "ジェーエルピーティー"),
]
_DIGIT = str.maketrans("０１２３４５６７８９", "0123456789")


def readable(text: str) -> str:
    """Teks yang dikirim ke mesin suara (tampilan di layar tidak berubah)."""
    t = text.translate(_DIGIT)
    for rx, to in _WORDS:
        t = rx.sub(to, t)
    t = re.sub(r"[〜～]", "", t)
    t = re.sub(r"[★☆]", "星", t)
    return re.sub(r"[＿_]+|[（(]\s*[)）]", "、", t)


_PUNCT = "「」『』、。，．！？!?…・,. 　\n"
_GROUP = re.compile(f"[{re.escape(_PUNCT)}]+")
_HARD = set("、。，．！？!?…,.\n")
# Partikel atau kopula tepat setelah tanda kutip tutup: disambung ke kata di dalam kutip, tanpa jeda dan tanpa naik nada
_TAIL = re.compile(r"^(?:を|に|が|は|の|と|で|も|か|や|へ|です|でした|という|といい|から|まで)")


def _marks(text: str) -> list[re.Match]:
    """Kelompok tanda baca di tengah kalimat, urut. Tiap kelompok = satu jeda di hasil /audio_query."""
    return [m for m in _GROUP.finditer(text) if m.start() > 0 and m.end() < len(text) and any(c not in "・ 　" for c in m.group())]


def smooth(text: str, query: dict) -> bool:
    """Hapus jeda yang hanya berasal dari tanda kutip. True bila frasa digabung (nada perlu dihitung ulang)."""
    phrases = query.get("accent_phrases") or []
    at = [i for i, p in enumerate(phrases[:-1]) if p.get("pause_mora")]
    marks = _marks(text)
    if len(at) != len(marks):  # mesin membaca tanda baca berbeda dari dugaan, biarkan apa adanya
        return False
    merge = []
    for i, m in zip(at, marks, strict=True):
        if set(m.group()) & _HARD:
            continue
        if "「" in m.group() or "『" in m.group():
            phrases[i]["pause_mora"]["vowel_length"] = min(phrases[i]["pause_mora"]["vowel_length"], 0.12)
            continue
        phrases[i]["pause_mora"] = None
        if _TAIL.match(text[m.end():]) and len(phrases[i + 1]["moras"]) <= 2:
            merge.append(i)
    for i in reversed(merge):
        nxt = phrases.pop(i + 1)
        phrases[i]["moras"] += nxt["moras"]
        phrases[i]["pause_mora"] = nxt.get("pause_mora")
        phrases[i]["is_interrogative"] = nxt.get("is_interrogative", False)
    return True

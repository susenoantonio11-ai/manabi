"""Mengenali jenis satu soal menurut format ujian resmi (docs/128, user 2026-12-26 05:48 WIB): soal gambar, cara baca kanji, pola
kalimat, percakapan, pengumuman, dan seterusnya. Tidak ada AI dan tidak ada yang ditulis ke database.

Jenis yang sudah tertulis di Question Bank dipakai langsung. Selain itu dihitung dengan naive Bayes dari ciri soalnya (gambar, bagian
kosong, kata bergaris bawah, bacaan, perintah soal): P(jenis | ciri) sebanding hasil kali P(ciri | jenis), jumlahnya selalu 1.
Hanya jenis di kelas soal itu yang dibandingkan, jadi soal kanji tidak pernah dianggap soal mendengar.
"""
import math
import re
import unicodedata
from collections.abc import Mapping
from dataclasses import dataclass

JLPT: dict[str, tuple[str, ...]] = {
    "kanji": ("kanji_reading", "orthography"),
    "vocabulary": ("context", "word_formation", "paraphrase", "usage"),
    "grammar": ("fill_blank", "sentence_order", "text_grammar"),
    "reading": ("comprehension", "integrated", "info_retrieval"),
    "listening": ("listening_task", "listening_point", "listening_summary", "listening_utterance", "quick_response", "listening_integrated"),
}
_WORDS = ("word_meaning", "word_usage", "jft_kanji_reading", "kanji_usage")
JFT: dict[str, tuple[str, ...]] = {
    "kanji": _WORDS, "vocabulary": _WORDS, "grammar": ("grammar", "expression"), "reading": ("content", "information_search"),
    "listening": ("conversation", "shops_public", "announcement"),
}
_L = JLPT["listening"]
# Urutan Mondai 聴解 per level, untuk soal dari materi Choukai (choukai_mondai_1 dan seterusnya)
_MONDAI = {1: (_L[0], _L[1], _L[2], _L[4], _L[5]), 2: (_L[0], _L[1], _L[2], _L[4], _L[5]), 3: (_L[0], _L[1], _L[2], _L[3], _L[4]),
           4: (_L[0], _L[1], _L[3], _L[4]), 5: (_L[0], _L[1], _L[3], _L[4])}

# Peluang satu ciri terlihat di jenis itu. Yang tidak ditulis = RARE.
RARE = 0.03
CUES: dict[str, dict[str, float]] = {
    "kanji_reading": {"読み方": 0.9, "kata diuji": 0.95, "pilihan kana": 0.95},
    "orthography": {"漢字で書く": 0.9, "kata diuji": 0.9},
    "word_formation": {"入れる": 0.9, "kosong": 0.95, "pilihan pendek": 0.9},
    "context": {"入れる": 0.9, "kosong": 0.95, "pilihan pendek": 0.1},
    "paraphrase": {"意味が近い": 0.95, "kata diuji": 0.9},
    "usage": {"使い方": 0.95, "pilihan panjang": 0.95, "kata diuji": 0.6},
    "fill_blank": {"入れる": 0.9, "kosong": 0.95, "pilihan kana": 0.5},
    "sentence_order": {"★": 0.97, "kosong": 0.8},
    "text_grammar": {"文章全体": 0.8, "入れる": 0.6, "kosong": 0.8, "bacaan": 0.6, "pilihan kana": 0.3},
    "comprehension": {"文章を読む": 0.85, "bacaan": 0.95, "pilihan panjang": 0.6},
    "integrated": {"AとB": 0.9, "文章を読む": 0.6, "bacaan": 0.95, "pilihan panjang": 0.8},
    "info_retrieval": {"情報": 0.8, "bacaan": 0.9, "gambar": 0.3},
    "listening_task": {"まず質問": 0.7, "gambar": 0.3},
    "listening_point": {"まず質問": 0.8, "そのあと": 0.6},
    "listening_summary": {"何も印刷": 0.9},
    "listening_utterance": {"絵を見る": 0.9, "gambar": 0.8, "tiga pilihan": 0.95},
    "quick_response": {"何も印刷": 0.5, "返事": 0.8, "tiga pilihan": 0.95},
    "listening_integrated": {"長め": 0.7},
    # JFT-Basic. Soal gambar = 語の意味
    "word_meaning": {"gambar": 0.95, "絵を見る": 0.7, "意味が近い": 0.3, "kosong": 0.4, "pilihan kana": 0.6, "pilihan kanji": 0.5},
    "word_usage": {"入れる": 0.7, "kosong": 0.95, "pilihan kana": 0.8},
    "jft_kanji_reading": {"読み方": 0.8, "kata diuji": 0.9, "pilihan kana": 0.95},
    "kanji_usage": {"入れる": 0.6, "kosong": 0.8, "漢字で書く": 0.3, "pilihan kanji": 0.95},
    "grammar": {"入れる": 0.7, "kosong": 0.9, "pilihan kalimat": 0.05},
    "expression": {"入れる": 0.5, "kosong": 0.8, "pilihan kalimat": 0.8},
    "conversation": {"percakapan": 0.6},
    "shops_public": {"tempat umum": 0.85, "percakapan": 0.4},
    "announcement": {"pengumuman": 0.85, "tempat umum": 0.3},
    "content": {"bacaan": 0.9, "文章を読む": 0.5, "gambar": 0.15},
    "information_search": {"情報": 0.75, "bacaan": 0.6, "gambar": 0.5},
}
_WORDS_IN = {
    "読み方": ("読み方", "よみかた", "kanji word read"), "漢字で書く": ("漢字で書", "正しく書"),
    "意味が近い": ("意味が最も近い", "意味がもっとも近い", "言い換え", "意味が近い"), "使い方": ("使い方",), "★": ("★",),
    "入れる": ("に入れる", "に入る", "を入れ", "best fits in", "fits best"), "文章全体": ("文章全体", "文章の内容を考えて"), "文章を読む": ("文章を読", "文章は"),
    "AとB": ("AとB",), "情報": ("ページ", "お知らせ", "情報", "ポスター", "メニュー", "notice", "poster", "menu", "schedule"),
    "まず質問": ("まず質問",), "そのあと": ("そのあと", "せんたくしを読"), "何も印刷": ("何も印刷", "何もいんさつ", "問題用紙に何も"),
    "絵を見る": ("絵を見", "えを見", "illustration"), "返事": ("返事",), "長め": ("長めの話",),
}
# Tempat dan pengumuman juga dicari di naskah audionya
_HEARD = {
    "tempat umum": ("店員", "いらっしゃいませ", "レジ", "駅員", "受付", "市役所", "区役所", "郵便局", "銀行", "病院", "薬局", "レストラン", "スーパー", "コンビニ",
                    "at a shop", "at a store", "station", "hospital", "city hall", "post office", "restaurant", "supermarket"),
    "pengumuman": ("アナウンス", "放送", "お知らせします", "ご案内", "皆様", "みなさま", "announcement", "instruction"),
    "percakapan": ("二人", "話して", "会話", "two people", "talking"),
}
_NAMES = tuple(dict.fromkeys([*_WORDS_IN, *_HEARD, *(c for t in CUES.values() for c in t)]))
_BLANK = re.compile(r"[（(\[［][\s　]*[)）\]］]|[＿_]{2,}|＿|★")
_KANJI = re.compile(r"[一-龯々]")


@dataclass(frozen=True)
class Facts:
    category: str
    question_type: str | None = None
    prompt: str = ""
    stem: str = ""
    passage: str = ""                   # bacaan, atau naskah untuk soal mendengar
    target: str = ""
    options: tuple[str, ...] = ()
    image: bool = False
    level: int | None = None


def written_kind(f: Facts, jft: bool) -> str | None:
    """Jenis yang tertulis di Question Bank dalam susunan ujian ini. None = belum tertulis atau dari ujian lain."""
    t = f.question_type or ""
    if t.startswith("choukai_mondai_"):
        n, order = t.removeprefix("choukai_mondai_"), _MONDAI[f.level or 3]
        t = order[int(n) - 1] if n.isdigit() and 1 <= int(n) <= len(order) else ""
    elif t == "integrated" and f.category == "listening":
        t = "listening_integrated"
    elif jft:
        t = {"kanji_reading": "jft_kanji_reading", "orthography": "kanji_usage", "comprehension": "content", "info_retrieval": "information_search",
             "context": "" if f.image else "word_usage", "usage": "word_usage", "paraphrase": "word_meaning"}.get(t, t)
    return t if t in (JFT if jft else JLPT)[f.category] else None


def cues(f: Facts) -> frozenset[str]:
    prompt = unicodedata.normalize("NFKC", f.prompt)
    found = {name for name, words in _WORDS_IN.items() if any(w in prompt for w in words)}
    if f.category == "listening":
        heard = f"{prompt} {f.stem} {f.passage}"
        found |= {name for name, words in _HEARD.items() if any(w in heard for w in words)}
    elif f.passage:
        found.add("bacaan")
    if "★" in f.stem:
        found.add("★")
    if _BLANK.search(unicodedata.normalize("NFKC", f.stem)):
        found.add("kosong")
    if f.target or "<u>" in f.stem:
        found.add("kata diuji")
    if f.image:
        found.add("gambar")
    if f.options:
        size = sum(map(len, f.options)) / len(f.options)
        kanji = sum(bool(_KANJI.search(o)) for o in f.options)
        if not kanji:
            found.add("pilihan kana")
        elif kanji == len(f.options):
            found.add("pilihan kanji")
        if size > 14:
            found.add("pilihan panjang")
        if size <= 2:
            found.add("pilihan pendek")
        if len(f.options) == 3:
            found.add("tiga pilihan")
        if sum(o.rstrip().endswith(("。", "？", "?", "か", "ね", "よ")) for o in f.options) > len(f.options) / 2:
            found.add("pilihan kalimat")
    return frozenset(found)


def chances(f: Facts, jft: bool = False) -> dict[str, float]:
    """P(jenis | ciri soal) untuk semua jenis di kelas soal itu. Jumlahnya 1."""
    kinds = (JFT if jft else JLPT)[f.category]
    written = written_kind(f, jft)
    if written:
        return {k: float(k == written) for k in kinds}
    found = cues(f)
    score = {k: sum(math.log(p if c in found else 1 - p) for c in _NAMES for p in (CUES[k].get(c, RARE),)) for k in kinds}
    top = max(score.values())
    z = {k: math.exp(v - top) for k, v in score.items()}
    total = sum(z.values())
    return {k: v / total for k, v in z.items()}


# Panjang bacaan (huruf) yang masih disebut 短文 dan 中文 di setiap level. Perkiraan MANABI, bukan batas resmi.
_LENGTH = {5: (130, 10**9), 4: (180, 10**9), 3: (280, 480), 2: (330, 750), 1: (330, 700)}
_CLAIM = re.compile(r"筆者.{0,20}(主張|言いたい|考え)|(主張|言いたいこと).{0,12}(どれ|何)")


def reading_kind(level: int, passage: str, questions: str, available: Mapping[str, int] | set[str]) -> str:
    """Bacaan 内容理解 dibedakan dari panjangnya. 主張理解 = bacaan panjang yang menanyakan pendapat penulis."""
    n, (short, mid) = len(re.sub(r"\s", "", passage)), _LENGTH[level]
    if n <= short:
        return "reading_short"
    if n <= mid:
        return "reading_mid"
    if "reading_claim" in available and ("reading_long" not in available or _CLAIM.search(questions)):
        return "reading_claim"
    return "reading_long"

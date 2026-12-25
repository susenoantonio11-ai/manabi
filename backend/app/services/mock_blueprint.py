"""Struktur Mock Examination per level JLPT.

Angka resmi (diperiksa 2026-12-13, situs jlpt.jp sedang maintenance, jadi dicek lewat ringkasan Wikipedia
"Japanese-Language Proficiency Test" yang mengutip jlpt.jp, dan cocok dengan spesifikasi antonio):
- Waktu tes: N1 110 + 55, N2 105 + 50, N3 30 + 70 + 40, N4 25 + 55 + 35, N5 20 + 40 + 30 menit.
- Bagian skor: N1-N3 言語知識 / 読解 / 聴解 masing-masing 0-60, N4-N5 言語知識・読解 0-120 dan 聴解 0-60.
- Batas lulus total: N1 100, N2 90, N3 95, N4 90, N5 80 dari 180. Batas per bagian 19 (N4-N5: 38 untuk
  言語知識・読解 dan 19 untuk 聴解).

TARGET mengikuti susunan 問題 format JLPT (user 2026-12-25, docs/120): N5 67, N4 85, N3 101, N2 101, N1 96 soal. 漢字 = 漢字読み +
表記, sisanya 語彙. Jumlah soal resmi bisa sedikit berbeda tiap tes, dan simulasi tetap dibatasi oleh soal berkunci yang
benar-benar tersedia. Susunan per 問題 ada di frontend/src/components/exam/exam-format.ts, jumlahnya harus sama.
"""
from app.models.enums import Category

# Versi struktur dan waktu ujian. Naikkan bila tabel di bawah berubah, sesi lama menyimpan versi yang dipakainya.
BLUEPRINT_VERSION = "2026-12"

K, V, G, R, L = Category.KANJI, Category.VOCABULARY, Category.GRAMMAR, Category.READING, Category.LISTENING
CATEGORY_ORDER = [K, V, G, R, L]
CATEGORY_LABEL = {K: "漢字", V: "語彙", G: "文法", R: "読解", L: "聴解"}

# (key, judul, kategori, menit resmi)
TIMED: dict[int, list[tuple[str, str, list[Category], int]]] = {
    1: [("lk_reading", "言語知識（文字・語彙・文法）・読解", [K, V, G, R], 110), ("listening", "聴解", [L], 55)],
    2: [("lk_reading", "言語知識（文字・語彙・文法）・読解", [K, V, G, R], 105), ("listening", "聴解", [L], 50)],
    3: [("vocab", "言語知識（文字・語彙）", [K, V], 30), ("grammar_reading", "言語知識（文法）・読解", [G, R], 70),
        ("listening", "聴解", [L], 40)],
    4: [("vocab", "言語知識（文字・語彙）", [K, V], 25), ("grammar_reading", "言語知識（文法）・読解", [G, R], 55),
        ("listening", "聴解", [L], 35)],
    5: [("vocab", "言語知識（文字・語彙）", [K, V], 20), ("grammar_reading", "言語知識（文法）・読解", [G, R], 40),
        ("listening", "聴解", [L], 30)],
}

_N1_3 = [("language", "言語知識（文字・語彙・文法）", [K, V, G], 60, 19), ("reading", "読解", [R], 60, 19),
         ("listening", "聴解", [L], 60, 19)]
_N4_5 = [("language_reading", "言語知識（文字・語彙・文法）・読解", [K, V, G, R], 120, 38),
         ("listening", "聴解", [L], 60, 19)]
# (key, judul, kategori, skor maks, minimal per bagian)
SCORING: dict[int, list[tuple[str, str, list[Category], int, int]]] = {1: _N1_3, 2: _N1_3, 3: _N1_3, 4: _N4_5, 5: _N4_5}
PASS_TOTAL = {1: 100, 2: 90, 3: 95, 4: 90, 5: 80}
TOTAL_MAX = 180

# Target simulasi MANABI per kategori, mengikuti susunan 問題 format JLPT
TARGET: dict[int, dict[Category, int]] = {
    1: {K: 6, V: 19, G: 19, R: 22, L: 30},
    2: {K: 10, V: 20, G: 21, R: 20, L: 30},
    3: {K: 14, V: 21, G: 22, R: 16, L: 28},
    4: {K: 12, V: 16, G: 21, R: 8, L: 28},
    5: {K: 12, V: 9, G: 17, R: 5, L: 24},
}
# Susunan 問題 per level: (key bagian di TIMED, nama 問題, bentuk soal di question_kind.py, jumlah). Sama dengan PAPERS di exam-format.ts.
_WORDS = (("漢字読み", "kanji_reading"), ("表記", "orthography"), ("文脈規定", "context"), ("言い換え類義", "paraphrase"), ("用法", "usage"))
_GRAMMAR = (("文の文法１", "fill_blank"), ("文の文法２", "sentence_order"), ("文章の文法", "text_grammar"))
_READING = {"内容理解・短文": "reading_short", "内容理解・中文": "reading_mid", "内容理解・長文": "reading_long",
            "統合理解": "integrated", "主張理解": "reading_claim", "情報検索": "info_retrieval"}
_LISTENING = {"課題理解": "listening_task", "ポイント理解": "listening_point", "概要理解": "listening_summary",
              "発話表現": "listening_utterance", "即時応答": "quick_response", "統合理解": "listening_integrated"}
Mondai = tuple[str, str, str, int]


def _mondai(level: int, words: list[int] | list[tuple[str, str, int]], grammar: tuple[int, int, int], reading: dict[str, int],
            listening: dict[str, int]) -> list[Mondai]:
    first = TIMED[level][0][0]
    second = TIMED[level][1][0] if len(TIMED[level]) == 3 else first
    named = [(n, f, w) for (n, f), w in zip(_WORDS, words, strict=False)] if isinstance(words[0], int) else words
    return [*((first, n, f, w) for n, f, w in named), *((second, n, f, w) for (n, f), w in zip(_GRAMMAR, grammar, strict=True)),
            *((second, n, _READING[n], w) for n, w in reading.items()), *(("listening", n, _LISTENING[n], w) for n, w in listening.items())]


MONDAI: dict[int, list[Mondai]] = {
    5: _mondai(5, [7, 5, 6, 3], (9, 4, 4), {"内容理解・短文": 2, "内容理解・中文": 2, "情報検索": 1},
               {"課題理解": 7, "ポイント理解": 6, "発話表現": 5, "即時応答": 6}),
    4: _mondai(4, [7, 5, 8, 4, 4], (13, 4, 4), {"内容理解・短文": 3, "内容理解・中文": 3, "情報検索": 2},
               {"課題理解": 8, "ポイント理解": 7, "発話表現": 5, "即時応答": 8}),
    3: _mondai(3, [8, 6, 11, 5, 5], (13, 5, 4), {"内容理解・短文": 4, "内容理解・中文": 6, "内容理解・長文": 4, "情報検索": 2},
               {"課題理解": 6, "ポイント理解": 6, "概要理解": 3, "発話表現": 4, "即時応答": 9}),
    2: _mondai(2, [("漢字読み", "kanji_reading", 5), ("表記", "orthography", 5), ("語形成", "word_formation", 3), ("文脈規定", "context", 7),
                   ("言い換え類義", "paraphrase", 5), ("用法", "usage", 5)], (12, 5, 4),
               {"内容理解・短文": 5, "内容理解・中文": 8, "統合理解": 2, "主張理解": 3, "情報検索": 2},
               {"課題理解": 5, "ポイント理解": 6, "概要理解": 5, "即時応答": 11, "統合理解": 3}),
    1: _mondai(1, [("漢字読み", "kanji_reading", 6), ("文脈規定", "context", 7), ("言い換え類義", "paraphrase", 6), ("用法", "usage", 6)], (10, 5, 4),
               {"内容理解・短文": 4, "内容理解・中文": 8, "内容理解・長文": 3, "統合理解": 2, "主張理解": 3, "情報検索": 2},
               {"課題理解": 5, "ポイント理解": 6, "概要理解": 5, "即時応答": 11, "統合理解": 3}),
}
# JFT-Basic: empat bagian, sekitar 12 soal per bagian dan sekitar 50 soal dalam 60 menit (jpf.go.jp/jft-basic/about, dicek 2026-12-26).
# Jumlah per jenis soal di dalam bagian TIDAK diumumkan resmi, jadi dibagi rata oleh MANABI dan selalu disebut perkiraan.
JFT_FORMAT: list[tuple[str, str, list[Category], list[tuple[str, str, int]]]] = [
    ("words", "文字と語彙", [K, V], [("語の意味", "word_meaning", 4), ("語の用法", "word_usage", 3), ("漢字の読み", "jft_kanji_reading", 3),
                                  ("漢字の意味と用法", "kanji_usage", 3)]),
    ("talk", "会話と表現", [G], [("文法", "grammar", 7), ("表現", "expression", 6)]),
    ("listening", "聴解", [L], [("社交的なやりとり", "conversation", 4), ("店や公共機関でのやりとり", "shops_public", 4),
                             ("指示、アナウンス", "announcement", 4)]),
    ("reading", "読解", [R], [("内容理解", "content", 6), ("情報検索", "information_search", 6)]),
]
JFT_MINUTES = 60
SCALES = {"full": 1.0, "half": 0.5, "mini": 0.25}

SOURCES = {"bank", "auto", "document"}
DISCLAIMER = ("Estimasi MANABI dari persentase jawaban benar, BUKAN skor resmi JLPT. Skor resmi adalah scaled score "
              "hasil equating statistik, jadi persentase benar tidak sama dengan skor resmi.")


def blueprint(level: int) -> dict:
    return {
        "level": level,
        "timed_sections": [{"key": k, "title": t, "categories": [c.value for c in cats], "official_minutes": m}
                           for k, t, cats, m in TIMED[level]],
        "scoring_sections": [{"key": k, "title": t, "categories": [c.value for c in cats], "max": mx, "min": mn}
                             for k, t, cats, mx, mn in SCORING[level]],
        "pass_total": PASS_TOTAL[level],
        "total_max": TOTAL_MAX,
        "target": {c.value: n for c, n in TARGET[level].items()},
        "official_total_minutes": sum(m for *_, m in TIMED[level]),
    }


def target_count(level: int, cat: Category, scale: float) -> int:
    return max(1, round(TARGET[level][cat] * scale))


def section_minutes(level: int, key: str, got: int) -> int:
    """Waktu resmi bagian, disesuaikan proporsional bila soal yang terkumpul lebih sedikit dari target penuh."""
    _, _, cats, minutes = next(t for t in TIMED[level] if t[0] == key)
    full = sum(TARGET[level][c] for c in cats)
    if got >= full:
        return minutes
    return max(3, round(minutes * got / full))

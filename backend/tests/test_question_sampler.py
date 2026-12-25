"""Rumus peluang soal otomatis (docs/130): jatah, undian dari beberapa paket, riwayat, dan pengenal pola."""
import math
from collections import Counter

from app.services import mock_blueprint as bp
from app.services import question_kind as qk
from app.services.question_sampler import Candidate, allocate, draw, freshness


def _pool(sizes, stratum="fill_blank", **kw):
    return [Candidate(f"{k}-{i}", stratum, k, **kw) for k, n in sizes.items() for i in range(n)]


def test_allocate_follows_the_exam_and_never_exceeds_the_stock():
    assert allocate(22, [13, 5, 4], [99, 99, 99]) == [13, 5, 4]
    assert allocate(20, [13, 5, 4], [6, 99, 99]) == [6, 8, 6]
    assert allocate(20, [13, 5, 4], [3, 2, 1]) == [3, 2, 1]
    assert allocate(10, [1, 0], [4, 9]) == [4, 6]           # bobot 0 = pengisi terakhir
    assert allocate(7, [1, 1, 1], [9, 9, 9]) == [3, 2, 2]


def test_big_and_small_packages_have_the_same_chance():
    pool = _pool({"besar": 200, "kecil": 20, "sedang": 60})
    seen = Counter(draw(pool, {"fill_blank": 1}, seed)[0].package for seed in range(6000))
    # Harapan 2000 per paket, simpangan baku sekitar 36,5: batasnya empat kali simpangan baku
    assert all(abs(n - 2000) < 150 for n in seen.values()), seen


def test_an_exam_is_mixed_from_many_packages_without_repeats():
    pool = _pool({f"p{i}": 20 for i in range(10)})
    for seed in range(200):
        got = draw(pool, {"fill_blank": 20}, seed)
        by = Counter(c.package for c in got)
        assert len({c.id for c in got}) == 20 and len(by) >= 7 and max(by.values()) <= 6
    # Dua paket saja: tidak pernah semuanya dari satu paket
    assert all(len({c.package for c in draw(_pool({"a": 50, "b": 50}), {"fill_blank": 6}, s)}) == 2 for s in range(500))


def test_same_seed_same_exam_whatever_the_row_order():
    pool = _pool({"a": 30, "b": 30})
    first = [c.id for c in draw(pool, {"fill_blank": 10}, 7)]
    assert first == [c.id for c in draw(pool[::-1], {"fill_blank": 10}, 7)] != [c.id for c in draw(pool, {"fill_blank": 10}, 8)]


def test_weight_changes_the_chance_in_proportion():
    pool = [Candidate("berat", "s", "a", 3.0), Candidate("ringan", "s", "a", 1.0)]
    n = sum(draw(pool, {"s": 1}, seed)[0].id == "berat" for seed in range(6000))
    assert abs(n / 6000 - 0.75) < 0.025


def test_a_passage_keeps_its_questions_together_and_in_order():
    pool = [Candidate(f"r{r}-{i}", "comprehension", r % 3, group=r, order=i) for r in range(8) for i in range(3)]
    for seed in range(100):
        got = draw(pool, {"comprehension": 6}, seed)
        assert [c.order for c in got] == [0, 1, 2] * 2 and got[0].group == got[2].group
    assert len(draw(pool, {"comprehension": 7}, 1)) == 7       # sisa satu tempat tetap diisi


def test_first_tier_comes_first_then_the_rest_fills_up():
    pool = _pool({"a": 4}) + _pool({"b": 40}, tier=1)
    got = draw(pool, {"fill_blank": 10}, 3)
    assert Counter(c.package for c in got) == {"a": 4, "b": 6}


def test_recent_questions_rarely_come_back():
    assert freshness(None) == 1 and math.isclose(freshness(0), 0.1) and freshness(14) < freshness(60) < 1


# ------------------------------------------------------------------ jenis soal

FILL = "（　　）に入れるのに最もよいものを、１・２・３・４から一つ選びなさい。"


def _kind(category, jft=False, **kw):
    p = qk.chances(qk.Facts(category, **kw), jft)
    assert math.isclose(sum(p.values()), 1)
    return max(p, key=p.get)


def test_recognizes_jlpt_kinds():
    assert _kind("kanji", stem="牛乳を冷やす。", target="冷やす", options=("さます", "ひやす", "こおす", "いやす")) == "kanji_reading"
    assert _kind("kanji", stem="ぎゅうにゅうをひやす。", target="ひやす", options=("冷やす", "冶やす", "令やす", "泠やす")) == "orthography"
    assert _kind("grammar", prompt=FILL, stem="毎日練習した（　　）、読めるようになった。", options=("せいで", "おかげで")) == "fill_blank"
    assert _kind("grammar", stem="あの店は ＿ ＿ ★ ＿ 人が多い。", options=("安い", "ので", "料理が", "いつも")) == "sentence_order"
    assert _kind("listening", image=True, options=("a", "b", "c"), prompt="えを見ながら質問を聞いてください。") == "listening_utterance"
    assert _kind("listening", question_type="choukai_mondai_4", level=3) == "listening_utterance"
    assert _kind("listening", question_type="choukai_mondai_4", level=1) == "quick_response"


def test_recognizes_jft_picture_and_other_kinds():
    assert _kind("vocabulary", True, image=True, options=("かぎ", "はさみ", "さいふ")) == "word_meaning"
    assert _kind("vocabulary", True, image=True, question_type="context", options=("かぎ", "はさみ", "さいふ")) == "word_meaning"
    assert _kind("vocabulary", True, stem="かおを （　　）。", options=("あらいます", "みがきます", "あびます")) == "word_usage"
    assert _kind("kanji", True, stem="<u>薬局</u>は えきの まえです。", options=("やくきょく", "やっきょう", "やっきょく")) == "jft_kanji_reading"
    assert _kind("kanji", True, stem="（　　）して ください。", options=("注文", "注射", "注意")) == "kanji_usage"
    assert _kind("grammar", True, stem="A：（　　）", options=("すみません。", "いただきます。", "おだいじに。")) == "expression"
    assert _kind("grammar", True, stem="こうえん（　　）たべます。", options=("で", "に", "を")) == "grammar"
    assert _kind("listening", True, prompt="You will hear an announcement at a station.") == "announcement"
    assert _kind("listening", True, passage="店員：いらっしゃいませ。") == "shops_public"
    assert _kind("listening", True, prompt="You will hear two people talking.") == "conversation"


def test_reading_is_split_by_length():
    have = {"reading_short", "reading_mid", "reading_long", "reading_claim"}
    assert [qk.reading_kind(1, "あ" * n, "", have) for n in (200, 500, 1000)] == ["reading_short", "reading_mid", "reading_long"]
    assert qk.reading_kind(1, "あ" * 1000, "筆者が最も言いたいことは何か。", have) == "reading_claim"
    assert qk.reading_kind(2, "あ" * 1000, "", have - {"reading_long"}) == "reading_claim"


def test_official_format_tables_agree():
    for level, rows in bp.MONDAI.items():
        cat = {k: c for c, kinds in qk.JLPT.items() for k in kinds} | {k: "reading" for k in ("reading_short", "reading_mid", "reading_long", "reading_claim")}
        total = Counter()
        for _, _, kind, n in rows:
            total[cat[kind]] += n
        assert dict(total) == {c.value: n for c, n in bp.TARGET[level].items()}
    assert sum(n for *_, kinds in bp.JFT_FORMAT for *_, n in kinds) == 50


def test_reading_without_a_clue_is_comprehension_not_information_search():
    """Soal bacaan dengan pilihan pendek tanpa petunjuk 情報検索 dulu terbaca sebagai 情報検索."""
    text = "駅の近くに新しい図書館ができて、多くの人が毎日ここで本を読んでいる。" * 5
    for options in (("勉強して", "食べて", "走って", "寝て"), ("駅が近いから", "本が好きな人が多いから", "静かだから", "新しいから")):
        for jft, want in ((False, "comprehension"), (True, "content")):
            p = qk.chances(qk.Facts("reading", None, "", "筆者は何が言いたいか。", text, "", options, False, 3), jft)
            assert max(p, key=p.get) == want
    info = qk.chances(qk.Facts("reading", None, "右のページは図書館の案内である。答えとして最もよいものを選びなさい。", "何時に行くか。", text, "", ("10時", "11時", "12時", "13時"), False, 3))
    assert max(info, key=info.get) == "info_retrieval"

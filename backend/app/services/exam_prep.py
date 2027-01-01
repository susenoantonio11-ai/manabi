"""Halaman Persiapan per kategori di Smart Exam Room (docs/129): semua soal di satu lembar, analisis, pembahasan, dan susunan sesi.

Soalnya sama dengan Ruang Belajar, yaitu Learning Materials yang sudah tayang di level itu (atau materi JFT). Hasil setiap soal diambil
dari jawaban terakhir siswa di semua latihan, kuis, dan ujian yang sudah dibuka jawabannya. Tidak ada angka yang ditebak: bentuk soal yang
tidak bisa dikenali masuk ke その他, dan analisis yang datanya belum ada dikirim kosong.
"""
import random
import re
import uuid
from collections import Counter
from dataclasses import dataclass, field

from sqlalchemy import func, not_, select
from sqlalchemy.orm import Session

from app.models import ExamSession, GrammarPattern, Question, QuestionExplanation, QuestionOption, ReadingPassage, User, UserAnswer
from app.models.content import question_grammar
from app.models.enums import Category, ExamKind, ExamStatus, ExplanationKind, PracticeMode
from app.models.learning import ExamSessionQuestion
from app.schemas.practice import PrepAnalysis, PrepBar, PrepHeard, PrepMissesOut, PrepOut, PrepPick, PrepRow, PrepSessionIn, PrepTime
from app.schemas.question_bank import CatalogSessionIn
from app.services import exam_program
from app.services import learning_catalog_service as catalog
from app.services.lesson_material import _MONDAI, LISTENING, reading_type
from app.services.practice_service import _err, _gradable, _store, question_level, reveal_of, session_items
from app.services.study_room import Entry, State, entry_state

K, V, G, R, L = Category.KANJI, Category.VOCABULARY, Category.GRAMMAR, Category.READING, Category.LISTENING
CATS = [K, V, G, R, L]
OTHER = "その他"
MAX_PICKS = 3
MAX_IDS = 100
# Soal yang dibiarkan terbuka tidak dihitung sebagai waktu mengerjakan
MAX_MS = 15 * 60 * 1000

# Nama 問題 sama dengan PAPERS di frontend/src/components/exam/exam-format.ts
_TYPE = {
    "kanji_reading": "漢字読み", "orthography": "表記", "word_formation": "語形成", "context": "文脈規定", "paraphrase": "言い換え類義", "usage": "用法",
    "fill_blank": "文の文法１", "sentence_order": "文の文法２", "text_grammar": "文章の文法", "info_retrieval": "情報検索",
    "listening_task": "課題理解", "listening_point": "ポイント理解", "listening_summary": "概要理解", "listening_utterance": "発話表現", "quick_response": "即時応答",
    "listening_integrated": "統合理解", "integrated": "統合理解",
}
_OF = {K: {"漢字読み", "表記"}, V: {"語形成", "文脈規定", "言い換え類義", "用法"}, G: {"文の文法１", "文の文法２", "文章の文法"},
       R: {"情報検索", "統合理解"}, L: {"課題理解", "ポイント理解", "概要理解", "発話表現", "即時応答", "統合理解"}}
# Petunjuk soal dipakai bila jenis soalnya belum diisi di Question Bank
_PROMPT = {
    K: [(r"読み方|よみかた", "漢字読み"), (r"漢字で|かんじで", "表記")],
    V: [(r"使い方", "用法"), (r"意味が(最も|もっとも)?近い|だいたい同じ|言い換え", "言い換え類義"), (r"（\s*）|\(\s*\)", "文脈規定")],
    G: [(r"[★＊]", "文の文法２"), (r"文章全体|文章を読んで", "文章の文法"), (r"（\s*）|\(\s*\)", "文の文法１")],
}
# Bentuk soal resmi JFT-Basic yang bisa dikenali dari jenis soal di Question Bank
_JFT = {"kanji_reading": "漢字の読み", "orthography": "漢字の意味と用法", "paraphrase": "語の意味", "context": "語の用法", "usage": "語の用法",
        "fill_blank": "文法", "sentence_order": "文法", "text_grammar": "文法", "info_retrieval": "情報検索"}
_JFT_CAT = {K: "漢字の読み", V: "語の意味", G: "表現", R: "内容理解", L: "内容理解"}
_LONG = {"short": "内容理解・短文", "mid": "内容理解・中文", "long": "内容理解・長文"}


def mondai_of(exam: str, level: int, cat: Category, kind: str | None, text: str = "", chars: int = 0) -> str:
    """問題 satu soal. Panjang bacaan hanya perkiraan dari jumlah hurufnya (halaman menuliskannya)."""
    if exam == "jft":
        return _JFT.get(kind or "", _JFT_CAT[cat])
    if cat == L and (m := re.fullmatch(r"choukai_mondai_(\d+)", kind or "")):
        names = _MONDAI[level]
        n = int(m[1])
        return LISTENING[names[n - 1]] if 1 <= n <= len(names) else OTHER
    name = _TYPE.get(kind or "")
    if name in _OF[cat]:
        return name
    if cat == R:
        if not chars:
            return OTHER
        length = reading_type(chars, level)
        if length == "long" and level == 2:
            return "主張理解"  # N2 tidak punya 長文, bacaan panjangnya 主張理解
        return _LONG["mid" if length == "long" and level >= 4 else length]
    return next((n for pattern, n in _PROMPT.get(cat, []) if re.search(pattern, text)), OTHER)


@dataclass
class Item:
    id: uuid.UUID
    cat: Category
    mondai: str
    stem: str
    target: str | None
    group: str            # bacaan yang sama dikerjakan berurutan
    order: int
    state: State | None = None
    answer: UserAnswer | None = None
    entry: Entry = field(default_factory=dict)  # type: ignore[arg-type]
    once: bool = False    # simulasi dengan audio sekali putar


def _pool(db: Session, user: User, exam: str, level: int) -> tuple[list[uuid.UUID], dict[uuid.UUID, int]]:
    """Semua soal yang siap dan levelnya. JFT = materi yang judul atau foldernya memuat JFT, sama dengan `isJftMaterial` di halaman."""
    found: dict[uuid.UUID, int] = {}
    for lv in ([5, 4, 3, 2, 1] if exam == "jft" else [level]):
        ids: list[uuid.UUID] = []
        if exam == "jft":
            ids = [m.id for m in catalog.catalog(db, user, lv).materials if re.search(r"\bjft\b", f"{m.title} {m.folder_path or ''}", re.I)]
            if not ids:
                continue
        body = CatalogSessionIn(level=lv, categories=[c.value for c in CATS]).model_copy(update={"material_ids": ids})
        stmt, _ = catalog._pool(db, user, body)
        if stmt is not None:
            for qid, _cat in db.execute(stmt):
                found.setdefault(qid, lv)
    return list(found), found


def _bank(db: Session, user: User, exam: str, level: int) -> dict[uuid.UUID, int]:
    """Soal yang bisa diambil tombol Mulai (`exam_setup.load`). Tanpa ini jawaban siswa hilang dari analisis dan pembahasan (docs/230)."""
    jft = exam_program.is_jft(db)
    stmt = select(Question.id).where(_gradable(user, False), Question.category.in_(CATS))
    return dict.fromkeys(db.scalars(stmt.where(jft) if exam == "jft" else stmt.where(not_(jft), question_level() == level)), level)


def load(db: Session, user: User, exam: str, level: int) -> list[Item]:
    _, levels = _pool(db, user, exam, level)
    levels = {**_bank(db, user, exam, level), **levels}
    ids = list(levels)
    if not ids:
        return []
    items: dict[uuid.UUID, Item] = {}
    length = func.length(func.regexp_replace(func.coalesce(ReadingPassage.passage_text, Question.passage_ja, ""), r"\s", "", "g"))
    for q in db.execute(select(Question.id, Question.category, Question.question_type, Question.prompt_ja, Question.stem_ja, Question.target_text,
                               Question.passage_id, Question.question_order, length.label("chars"))
                        .outerjoin(ReadingPassage, ReadingPassage.id == Question.passage_id).where(Question.id.in_(ids)).order_by(Question.code)):
        items[q.id] = Item(id=q.id, cat=q.category, stem=q.stem_ja, target=q.target_text, group=str(q.passage_id or q.id), order=q.question_order or 0,
                           mondai=mondai_of(exam, levels[q.id], q.category, q.question_type, f"{q.prompt_ja or ''}\n{q.stem_ja}", q.chars or 0))
    answers = list(db.scalars(select(UserAnswer).where(UserAnswer.user_id == user.id, UserAnswer.question_id.in_(ids)).order_by(UserAnswer.answered_at)))
    sessions = {s.id: s for s in db.execute(select(ExamSession.id, ExamSession.mode, ExamSession.status, ExamSession.config).where(
        ExamSession.id.in_({a.exam_session_id for a in answers if a.exam_session_id})))}
    for a in answers:
        s = sessions.get(a.exam_session_id) if a.exam_session_id else None
        # Ujian yang masih berjalan tidak ikut, supaya hasilnya tidak bocor lewat halaman ini
        if s is not None and reveal_of(s) != "each" and s.status == ExamStatus.IN_PROGRESS:
            continue
        config = (s.config if s else None) or {}
        it = items[a.question_id]
        it.answer = a
        it.entry = (config.get("study") or {}).get(str(a.question_id), {})
        it.once = config.get("audio_replay") == "once"
        it.state = entry_state(it.entry, a.is_correct)
    return list(items.values())


# ------------------------------------------------------------------ lembar dan analisis

def _rows(items: list[Item]) -> list[PrepRow]:
    rows: dict[tuple[Category, str], PrepRow] = {}
    for i in items:
        r = rows.setdefault((i.cat, i.mondai), PrepRow(category=i.cat, mondai=i.mondai))
        setattr(r, i.state or "fresh", getattr(r, i.state or "fresh") + 1)
    return sorted(rows.values(), key=lambda r: CATS.index(r.category))


_VOICE = str.maketrans("がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ", "かきくけこさしすせそたちつてとはひふへほはひふへほ")
_SMALL = str.maketrans("っゃゅょ", "つやゆよ")
_HAN = re.compile(r"[\u3400-\u9fff々]")
_KANA = re.compile(r"[\u3041-\u30ffー]+")


def trap(key: str, other: str) -> str:
    """Bedanya satu pilihan kanji dengan jawaban benar, dihitung dari hurufnya: bunyi panjang, bunyi berubah, huruf kecil, okurigana,
    kanji yang mirip, atau bacaan lain."""
    a, b = key.strip(), other.strip()
    if _HAN.search(a) or _HAN.search(b):
        return "okurigana" if _HAN.findall(a) == _HAN.findall(b) else "similar"
    if a.translate(_VOICE) == b.translate(_VOICE):
        return "voiced"
    if a.translate(_SMALL) == b.translate(_SMALL) or a.replace("っ", "") == b.replace("っ", ""):
        return "small"
    long, short = (a, b) if len(a) > len(b) else (b, a)
    if len(long) - len(short) == 1 and any(long[i] in "うおいあえー" and long[:i] + long[i + 1:] == short for i in range(1, len(long))):
        return "long"
    return "reading"


def word_kind(word: str) -> str:
    w = re.sub(r"[\s・～〜]", "", word)
    if re.fullmatch(r"[\u30a0-\u30ff]+", w):
        return "katakana"
    if _HAN.search(w):
        return "mixed" if _KANA.search(w) else "kanji"
    return "hiragana"


_ASK = [("ref", r"指|それは|これは|そのこと|このこと"), ("opinion", r"筆者|言いたい|考え|述べ"), ("why", r"なぜ|理由|どうして|原因"),
        ("detail", r"いくら|いつ|どこ|だれ|誰|何[時人日曜]|どれ|どの")]
_TALK = [("change", r"やっぱり|やはり|あ、でも|変わっ|変更"), ("favour", r"ても?らっ|てくれ|てあげ|ていただ|てくださ"), ("number", r"[0-9０-９]|[一二三四五六七八九十]+(時|円|番|階|人|日|分)")]


def _pick(key: str, group: list[Item]) -> PrepPick | None:
    done = [i for i in group if i.state]
    wrong = [i for i in done if i.state == "again"]
    if not wrong:
        return None
    first = wrong + [i for i in group if i.state != "again"]
    return PrepPick(key=key, wrong=len(wrong), total=len(done), ids=[i.id for i in first][:MAX_IDS])


def _worst(picks: list[PrepPick | None]) -> list[PrepPick]:
    return sorted((p for p in picks if p), key=lambda p: (-p.wrong, p.total))[:MAX_PICKS]


def _bars(pairs: list[tuple[str, bool]]) -> list[PrepBar]:
    total: Counter[str] = Counter(k for k, _ in pairs)
    right: Counter[str] = Counter(k for k, ok in pairs if ok)
    bars = [PrepBar(key=k, right=right[k], total=n) for k, n in total.items()]
    return sorted(bars, key=lambda b: (b.right / b.total, -b.total))[:6]


def _confused(items: list[Item], options: dict[uuid.UUID, list[QuestionOption]], notes: dict[uuid.UUID, dict[int, str]]) -> list[PrepPick]:
    """Pasangan pilihan yang tertukar: jawaban benar dan yang dipilih siswa. Soal lain dengan jawaban yang sama ikut dilatih."""
    key = {i.id: next((o.text_ja.strip() for o in options.get(i.id, []) if o.is_correct), "") for i in items}
    pairs: dict[tuple[str, str], list[tuple[Item, QuestionOption]]] = {}
    for i in items:
        mine = next((o for o in options.get(i.id, []) if i.answer and o.id == i.answer.selected_option_id), None)
        if i.state == "again" and mine and not mine.is_correct and key[i.id]:
            a, b = key[i.id], mine.text_ja.strip()
            pairs.setdefault((a, b) if (b, a) not in pairs else (b, a), []).append((i, mine))
    out = []
    for (a, b), found in pairs.items():
        p = _pick(a, [i for i in items if key[i.id] in (a, b)])
        if p:
            p.other = b
            p.kind = trap(a, b) if found[0][0].cat == K else None
            p.wrong = len(found)
            p.note = next((n for i, o in reversed(found) if (n := notes.get(i.id, {}).get(o.position))), None)
            out.append(p)
    return _worst(out)


def analyse(db: Session, items: list[Item]) -> dict[str, PrepAnalysis]:
    done = [i for i in items if i.state]
    if not done:
        return {}
    options: dict[uuid.UUID, list[QuestionOption]] = {}
    for o in db.scalars(select(QuestionOption).where(QuestionOption.question_id.in_([i.id for i in items if i.cat in (K, V, G)])).order_by(QuestionOption.position)):
        options.setdefault(o.question_id, []).append(o)
    notes = {e.question_id: {n["position"]: n["note_id"] for n in e.content.get("options") or [] if n.get("note_id")}
             for e in db.scalars(select(QuestionExplanation).where(
                 QuestionExplanation.question_id.in_([i.id for i in done if i.state == "again"]), QuestionExplanation.language == "id",
                 QuestionExplanation.kind == ExplanationKind.DISTRACTORS)) if not e.content.get("stale")}
    aims = dict(db.execute(select(question_grammar.c.question_id, func.min(GrammarPattern.category)).join(
        GrammarPattern, GrammarPattern.id == question_grammar.c.grammar_id).where(
        question_grammar.c.question_id.in_([i.id for i in done if i.cat == G])).group_by(question_grammar.c.question_id)).all())
    out: dict[str, PrepAnalysis] = {}
    for cat in CATS:
        mine, seen = [i for i in items if i.cat == cat], [i for i in done if i.cat == cat]
        if not seen:
            continue
        a = out[cat.value] = PrepAnalysis()
        if cat in (K, V, G):
            a.picks = _confused(mine, options, notes)
        if cat == K:
            pairs = []
            for i in seen:
                key = next((o.text_ja for o in options[i.id] if o.is_correct), "")
                hit = next((trap(key, o.text_ja) for o in options[i.id] if i.answer and o.id == i.answer.selected_option_id and not o.is_correct), None)
                pairs += [(t, i.state != "again" or t != hit) for t in {trap(key, o.text_ja) for o in options[i.id] if not o.is_correct}]
            a.bars = _bars(pairs)
        elif cat == V:
            a.bars = _bars([(word_kind(i.target or next((o.text_ja for o in options[i.id] if o.is_correct), "")), i.state != "again") for i in seen])
        elif cat == G:
            a.bars = _bars([(c, i.state != "again") for i in seen if (c := (aims.get(i.id) or "").strip())])
        elif cat == R:
            times: dict[str, list[int]] = {}
            for i in seen:
                if i.answer and i.answer.time_spent_ms and i.answer.time_spent_ms <= MAX_MS:
                    times.setdefault(i.mondai, []).append(i.answer.time_spent_ms)
            a.times = [PrepTime(mondai=m, seconds=round(sum(t) / len(t) / 1000), count=len(t)) for m, t in times.items()]
            a.picks = _worst([_pick(k, [i for i in mine if _first(_ASK, i.stem) == k]) for k in [*(k for k, _ in _ASK), "main"]])
        else:
            heard: dict[str, PrepHeard] = {}
            for i in seen:
                if not i.once and not i.entry.get("heard") and not i.entry.get("script"):
                    continue
                h = heard.setdefault(i.mondai, PrepHeard(mondai=i.mondai))
                part = ("wrong" if i.state == "again" else "script" if i.entry.get("script") else "once" if i.once or i.entry.get("heard") == 1 else "twice")
                setattr(h, part, getattr(h, part) + 1)
            a.heard = list(heard.values())
            scripts = dict(db.execute(select(Question.id, func.coalesce(Question.passage_ja, "")).where(Question.id.in_([i.id for i in mine]))).all())
            a.picks = _worst([_pick(k, [i for i in mine if re.search(p, scripts.get(i.id, ""))]) for k, p in _TALK])
    return out


def _first(rules: list[tuple[str, str]], text: str) -> str:
    return next((k for k, p in rules if re.search(p, text)), "main")


def overview(db: Session, user: User, exam: str, level: int) -> PrepOut:
    items = load(db, user, exam, level)
    return PrepOut(exam=exam, level=level, rows=_rows(items), analysis=analyse(db, items))


# ------------------------------------------------------------------ pembahasan

def misses(db: Session, user: User, exam: str, level: int, categories: list[Category], limit: int) -> PrepMissesOut:
    """Soal yang masih perlu diulang, terbaru dulu, dengan jawaban siswa dan penjelasan yang tersimpan."""
    found = [i for i in load(db, user, exam, level) if i.state == "again" and i.answer and (not categories or i.cat in categories)]
    found.sort(key=lambda i: i.answer.answered_at, reverse=True)
    top = found[:limit]
    refs = [ExamSessionQuestion(question_id=i.id, position=n, section=None, marked_for_review=False) for n, i in enumerate(top, 1)]
    out = session_items(db, refs, {i.id: i.answer for i in top}, closed=True, instant=True)
    return PrepMissesOut(total=len(found), items=out, mondai={i.id: i.mondai for i in top})


# ------------------------------------------------------------------ sesi

_FIRST = {"again": 0, None: 1, "helped": 2, "alone": 3}


def _draw(items: list[Item], count: int) -> list[Item]:
    """Yang perlu diulang dan yang belum dikerjakan didahulukan. Soal dari bacaan yang sama tidak dipisah."""
    groups: dict[str, list[Item]] = {}
    for i in items:
        groups.setdefault(i.group, []).append(i)
    order = sorted(groups.values(), key=lambda g: (min(_FIRST[i.state] for i in g), random.random()))
    return [i for g in order for i in sorted(g, key=lambda i: i.order)][:count]


def start(db: Session, user: User, body: PrepSessionIn) -> ExamSession:
    items = load(db, user, body.exam, body.level)
    chosen: list[Item] = []
    if body.question_ids:
        by_id = {i.id: i for i in items}
        chosen = [by_id[q] for q in dict.fromkeys(body.question_ids) if q in by_id]
    else:
        wanted = {"all": lambda i: True, "again": lambda i: i.state == "again", "fresh": lambda i: i.state is None}[body.scope]
        for t in body.take:
            chosen += _draw([i for i in items if i.cat == t.category and i.mondai == t.mondai and wanted(i)], t.count)
    if not chosen:
        raise _err(422, "no_questions", "Belum ada soal yang cocok dengan pilihan ini.")
    chosen = list({i.id: i for i in chosen}.values())
    cats = {i.cat for i in chosen}
    goal = "JFT" if body.exam == "jft" else f"N{body.level}"
    s = ExamSession(user_id=user.id, kind=ExamKind.PRACTICE, mode=PracticeMode.LEARNING, status=ExamStatus.IN_PROGRESS, total_questions=len(chosen),
                    config={"title": f"Persiapan {goal}", "level": None if body.exam == "jft" else body.level,
                            "filters": {"level": None if body.exam == "jft" else body.level, "categories": [c.value for c in CATS if c in cats]},
                            "prep": {"exam": body.exam, "level": body.level, "mondai": {str(i.id): i.mondai for i in chosen}}})
    return _store(db, user, s, [i.id for i in chosen])

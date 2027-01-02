"""Latihan per materi di Smart Classroom (docs/128): semua soal Question Bank tentang satu pola, kanji, kata, bacaan, atau
percakapan dikumpulkan menjadi satu latihan. Siswa memilih jumlahnya, pembagian bentuknya, dan asal soalnya.

Bekerja di atas mesin sesi Practice yang sama. Kunci materinya disimpan di config sesi (`material`), jadi tidak ada tabel baru.
Yang dikirim sebelum siswa menjawab hanya jumlah, supaya kunci jawabannya tidak bocor: kalimat contoh di "Dari mana soal ini
dikumpulkan" hanya diambil dari soal yang sudah pernah dijawab siswa itu.
"""
import random
import re
import uuid
from collections import Counter
from dataclasses import dataclass
from datetime import UTC, datetime

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import ExamSession, GrammarPattern, MediaAsset, Question, QuestionOption, ReadingPassage, User, UserAnswer
from app.models.content import question_grammar
from app.models.enums import Category, ExamKind, ExamStatus, PracticeMode
from app.schemas.material_practice import (
    ClozeItem, ClozeOut, MaterialForm, MaterialOpen, MaterialOrigin, MaterialOverview, MaterialSample, MaterialScope, MaterialScore,
    MaterialStart,
)
from app.services import exam_program, furigana, grammar_service
from app.services.grammar_norm import normalize
from app.services.pattern_match import Finder, Pattern, clean, compile_pattern, is_topic
from app.services.practice_service import _err, _gradable, _store, question_level
from app.services.question_service import _escape_like
from app.services.underline import plain

FORMS: dict[str, tuple[str, ...]] = {
    "grammar": ("fill", "order", "passage"),
    "kanji": ("reading", "writing", "context"),
    "vocabulary": ("reading", "context", "paraphrase", "usage"),
    "reading": ("content", "pointing", "gist"),
    "listening": ("task", "point", "reply", "talk"),
}
CATEGORIES = {"grammar": (Category.GRAMMAR, Category.READING), "kanji": (Category.KANJI, Category.VOCABULARY),
              "vocabulary": (Category.VOCABULARY, Category.KANJI), "reading": (Category.READING,), "listening": (Category.LISTENING,)}
REASONS = ("answer", "text")
RULE = 2                          # 2 = jawaban soalnya harus materi yang dipelajari (docs/245)
MIN_LINE = 6                      # kalimat yang lebih pendek terlalu umum untuk menandai satu bacaan
MIN_WORDS = 2
SAMPLE_SIDE = 16
BLANK = re.compile(r"[（(][\s　]*[)）]|[＿_]{2,}|[（(【\[][\s　]*[0-9０-９]{1,3}[\s　]*[)）】\]]")
STAR = "★"
ASKS_PASSAGE = re.compile(r"^(?:[（(【\[][0-9０-９]{0,3}[)）】\]]|[＿_]+)(?:の中)?に(?:は)?(?:何が)?(?:入る|入れる)")
SLOT = re.compile(r"[＿_]+[\s　]*")
_WIDE = str.maketrans("０１２３４５６７８９", "0123456789")


@dataclass
class Row:
    id: uuid.UUID
    category: Category
    type: str
    prompt: str
    stem: str
    target: str
    passage: str
    passage_id: uuid.UUID | None
    audio: uuid.UUID | None
    options: list[tuple[str, bool]]

    @property
    def right(self) -> str:
        return next((t for t, ok in self.options if ok), "")


@dataclass
class Hit:
    row: Row
    form: str
    reason: str
    sample: tuple[str, int, int] | None = None   # kalimat, awal, dan akhir bagian yang ditandai


# ------------------------------------------------------------------ mencocokkan

def _filled(row: Row, option: str) -> tuple[str, int, int] | None:
    """Kalimat soal dengan bagian kosongnya diisi satu pilihan. Bila kosongnya ada di bacaan, bacaan itu yang diisi."""
    asks = bool(row.passage) and ASKS_PASSAGE.match(clean(row.stem))  # （　）に入る最もよいものはどれですか: kosongnya di bacaan
    for in_passage, text in ((True, row.passage),) if asks else ((False, row.stem), (True, row.passage)):
        marks = list(BLANK.finditer(text))
        if in_passage and len(marks) > 1:
            # Beberapa bagian kosong: yang nomornya sama dengan nomor soal ini, atau tandanya sama (（　） bukan ＿＿)
            number = re.search(r"[0-9０-９]{1,3}", row.stem)
            if number:
                asked = number.group().translate(_WIDE)
                marks = [m for m in marks if re.sub(r"\D", "", m.group().translate(_WIDE)) == asked]
            else:
                mark = clean(row.stem)[:1]
                marks = [m for m in marks if asks and (m.group()[0] in "（(") == (mark in "（(")]
                marks = marks if len(marks) == 1 else []
        if marks:
            head, tail, o = clean(text[:marks[0].start()]), clean(text[marks[0].end():]), clean(option)
            return head + o + tail, len(head), len(head) + len(o)
    return None


def _grammar_form(row: Row) -> str:
    return "order" if STAR in row.stem else "passage" if row.passage else "fill"


def _grammar(row: Row, finder: Finder, linked: bool) -> Hit | None:
    """Hanya soal yang JAWABANNYA pola ini (docs/245). Pola yang sekadar tertulis di kalimat, bacaan, atau pilihan yang salah
    tidak dihitung, juga bila soalnya ditandai untuk pola ini: 電話をしている最中に、電池が（切れた） tidak menguji 最中に."""
    form = _grammar_form(row)
    right = clean(row.right)
    if not right:
        return None
    # Pola pendek (に, で) mudah salah cocok, jadi jawabannya harus persis pola itu, kecuali soalnya memang ditandai untuk pola ini
    if finder.pattern.short and not linked and not _exact(finder.pattern, right):
        return None
    if form == "order":
        # Yang ditanyakan bagian ★. Susunan utuhnya tidak disimpan, jadi tetangganya dicoba satu per satu.
        body = SLOT.split(clean(row.stem).replace(STAR, "＿"))
        others = [clean(t) for t, ok in row.options if not ok]
        befores, afters = ["", body[0][-6:], *others], ["", *others, body[-1][:6]]
        found = any(finder.tested(x + right + y, len(x), len(x) + len(right), linked=linked) for x in befores for y in afters if not x or x is not y)
        return Hit(row, form, "answer", None) if found else None
    text, a, b = _filled(row, row.right) or (right, 0, len(right))
    span = finder.tested(text, a, b, linked=linked)
    return Hit(row, form, "answer", (text, *span)) if span else None


def _not_others(db: Session, hits: list[Hit], linked: set[uuid.UUID], links: dict[uuid.UUID, set[uuid.UUID]]) -> list[Hit]:
    """Bentuknya sama tetapi soalnya ditandai untuk pola lain yang juga jawabannya (られる受身 dan られる尊敬): milik pola itu."""
    doubt = {h.row.id for h in hits if h.row.id in links and h.row.id not in linked}
    wanted = {gid for qid in doubt for gid in links[qid]}
    if not wanted:
        return hits
    others = {gid: Finder(p) for gid, name in db.execute(select(GrammarPattern.id, GrammarPattern.pattern).where(GrammarPattern.id.in_(wanted)))
              if (p := compile_pattern([name]))}
    return [h for h in hits if h.row.id not in doubt
            or not any(gid in others and _grammar(h.row, others[gid], True) for gid in links[h.row.id])]


def _exact(p: Pattern, option: str) -> bool:
    return p.regex.fullmatch(clean(option)) is not None


def _word_form(row: Row, kind: str) -> str:
    t, p = row.type, row.prompt
    if t == "kanji_reading" or "読み方" in p or "よみかた" in p:
        return "reading"
    if t == "orthography" or "漢字" in p and "読" not in p:
        return "writing" if kind == "kanji" else "reading"
    if kind == "kanji":
        return "context"
    if t == "paraphrase" or "近い" in p or "言い換え" in p:
        return "paraphrase"
    if t == "usage" or "使い方" in p:
        return "usage"
    return "context"


def _word(row: Row, kind: str, forms: list[re.Pattern[str]]) -> Hit | None:
    """Kanji atau kata: yang ditanyakan, atau yang menjadi jawabannya. Kata yang hanya lewat di kalimatnya,
    atau hanya menjadi pilihan yang salah, tidak dihitung."""
    form = _word_form(row, kind)

    def seen(text: str) -> tuple[str, int, int] | None:
        text = clean(text)
        return next(((text, *m.span()) for f in forms if (m := f.search(text))), None)

    stem = clean(row.stem)
    if (hit := seen(row.target)) or (form == "usage" and (hit := seen(stem if len(stem) < 12 else ""))):
        at = stem.find(hit[0])
        return Hit(row, form, "answer", (stem, at + hit[1], at + hit[2]) if at >= 0 else hit)
    if hit := seen(row.right):
        return Hit(row, form, "answer", hit)
    # Garis bawahnya hilang saat diunggah: soal cara baca tetap ikut bila jawabannya memang bacaan kata di kalimat itu
    if form == "reading" and not row.target and (hit := seen(stem)) and _reads(stem, hit, clean(row.right)):
        return Hit(row, form, "answer", hit)
    return None


def _reads(stem: str, hit: tuple[str, int, int], answer: str) -> bool:
    """Apakah `answer` bacaan kata yang ditandai, bukan bacaan kata lain di kalimat yang sama."""
    at = 0
    for m in furigana.morphemes(stem):
        end = at + len(m["surface"])
        if at < hit[2] and hit[1] < end and len(m["reading"]) > 1 and (answer.startswith(m["reading"]) or m["reading"].startswith(answer)):
            return True
        at = end
    return False


def _word_patterns(keys: list[str]) -> list[re.Pattern[str]]:
    """Kata kerja dan kata sifat juga dikenali saat berubah bentuk, lewat bagian kanjinya: 通う, 通って."""
    out = []
    for key in keys:
        k = clean(key)
        if not k:
            continue
        m = re.fullmatch(r"(.*[一-鿿々])([ぁ-ん]+)", k)
        if m and len(m.group(2)) <= 3:
            tail = m.group(2)[:-1]
            out.append(re.compile(re.escape(m.group(1) + tail) + r"[ぁ-ん]"))
        elif len(k) > 1 or re.match(r"[一-鿿々]", k):
            out.append(re.compile(re.escape(k)))
    return out


def _reading_form(row: Row) -> str:
    s = clean(row.stem + row.prompt)
    if re.search(r"「?(?:これ|それ|あれ|この|その|あの|ここ|そこ|こう|そう)[^。]{0,14}(?:とは|とあるが|は何|は、何|はどれ|はいつ|はどこ|はだれ|は誰)|何を指", s):
        return "pointing"
    if re.search(r"(?:筆者|作者|この文章|この文|著者)[^。]{0,16}(?:言いたい|考え|主張|伝えたい|まとめ|題|タイトル)|言いたいこと", s):
        return "gist"
    return "content"


def _listening_form(row: Row) -> str:
    t, p = row.type, clean(row.prompt)
    if t == "quick_response" or t.endswith("_mondai_4") or "返事" in p or "即時" in p:
        return "reply"
    if t in ("listening_task", "") or t.endswith("_mondai_1"):
        return "task"
    if t == "listening_point" or t.endswith("_mondai_2"):
        return "point"
    return "talk"


def _text(row: Row, kind: str, lines: list[str], words: list[str]) -> Hit | None:
    """Bacaan atau percakapan: soal yang memakai teks ini, lalu soal dari teks lain yang memakai beberapa kata yang sama dan
    jawabannya memuat salah satu kata itu."""
    text = clean(row.passage)
    if not text:
        return None
    form = _reading_form(row) if kind == "reading" else _listening_form(row)
    for line in lines:
        if (at := text.find(line)) >= 0:
            return Hit(row, form, "answer", (text, at, at + len(line)))
    found = [w for w in words if w in text]
    right = clean(row.right)
    if len(found) < MIN_WORDS or not any(w in right for w in found):
        return None
    at = text.find(found[0])
    return Hit(row, form, "text", (text, at, at + len(found[0])))


# ------------------------------------------------------------------ mengumpulkan

def _rows(db: Session, user: User, scope: MaterialScope) -> list[Row]:
    """Calon soal sebagai kolom biasa, bukan objek ORM, karena bisa ribuan dan hanya dicocokkan."""
    where = [_gradable(user, False), Question.category.in_(CATEGORIES[scope.kind])]
    if scope.kind in ("kanji", "vocabulary"):
        cores = {re.sub(r"[ぁ-ん]+$", "", clean(k)) or clean(k) for k in scope.keys}
        likes = [f"%{_escape_like(c)}%" for c in cores if c]
        if not likes:
            return []
        cols = (Question.stem_ja, Question.target_text)
        where.append(or_(*(c.like(x) for c in cols for x in likes),
                         select(QuestionOption.id).where(QuestionOption.question_id == Question.id,
                                                         or_(*(QuestionOption.text_ja.like(x) for x in likes))).exists()))
    if scope.kind == "listening" and scope.question_ids:
        where.append(Question.id.in_(scope.question_ids))
    elif scope.exam not in exam_program.exams_of(db, user):
        raise _err(403, "program_required", "Soal ini untuk siswa yang mengambil programnya.")
    else:
        jft = exam_program.is_jft(db)
        where.append(jft if scope.exam == "jft" else ~jft)
    found = db.execute(select(
        Question.id, Question.category, Question.question_type, Question.prompt_ja, Question.stem_ja, Question.target_text,
        Question.passage_ja, Question.passage_id, ReadingPassage.passage_text, Question.audio_asset_id, Question.audio_start_ms)
        .outerjoin(ReadingPassage, (ReadingPassage.id == Question.passage_id) & ReadingPassage.deleted_at.is_(None))
        .where(*where).order_by(Question.code)).all()
    options: dict[uuid.UUID, list[tuple[str, bool]]] = {}
    ids = [r.id for r in found]
    for start in range(0, len(ids), 5000):
        for qid, text, ok in db.execute(select(QuestionOption.question_id, QuestionOption.text_ja, QuestionOption.is_correct).where(
                QuestionOption.question_id.in_(ids[start:start + 5000])).order_by(QuestionOption.position)):
            options.setdefault(qid, []).append((text or "", bool(ok)))
    # Klip dari audio panjang sudah punya skripnya sendiri, jadi transkrip seluruh berkas tidak dipakai untuknya
    whole = {r.audio_asset_id for r in found if r.audio_asset_id and r.audio_start_ms is None}
    scripts = dict(db.execute(select(MediaAsset.id, MediaAsset.transcript_ja).where(MediaAsset.id.in_(whole))).all()) if whole else {}
    return [Row(r.id, r.category, r.question_type or "", r.prompt_ja or "", r.stem_ja or "", r.target_text or "",
                (plain(r.passage_text) if r.passage_text else r.passage_ja) or scripts.get(r.audio_asset_id) or "",
                r.passage_id, r.audio_asset_id, options.get(r.id, [])) for r in found]


def _finder(db: Session, user: User, g: GrammarPattern) -> Finder | None:
    p = compile_pattern([g.pattern])
    if p is None:
        return None
    return Finder(p, db.scalars(select(GrammarPattern.pattern).where(grammar_service.visible(user), GrammarPattern.id != g.id)))


def _collect(db: Session, user: User, scope: MaterialScope) -> list[Hit]:
    rows = _rows(db, user, scope)
    hits: list[Hit | None] = []
    if scope.kind == "grammar":
        g = grammar_service.get_visible(db, user, scope.grammar_id)
        finder = _finder(db, user, g)
        links: dict[uuid.UUID, set[uuid.UUID]] = {}
        for qid, gid in db.execute(select(question_grammar.c.question_id, question_grammar.c.grammar_id)):
            links.setdefault(qid, set()).add(gid)
        linked = {qid for qid, gids in links.items() if g.id in gids}
        # Materi berupa judul (敬語, 自動詞と他動詞) tidak punya satu bentuk yang bisa dicek, jadi tanda di soalnya yang dipakai
        if finder is None or is_topic(g.pattern, [str(e.get("ja") or "") for e in g.examples or []]):
            hits = [Hit(r, _grammar_form(r), "answer") for r in rows if r.id in linked]
        else:
            hits = [_grammar(r, finder, r.id in linked) for r in rows]
            hits = _not_others(db, [h for h in hits if h], linked, links)
    elif scope.kind in ("kanji", "vocabulary"):
        forms = _word_patterns(scope.keys)
        hits = [_word(r, scope.kind, forms) for r in rows] if forms else []
    elif scope.kind == "listening" and scope.question_ids:
        hits = [Hit(r, _listening_form(r), "answer") for r in rows]
    else:
        lines = [x for x in (clean(x) for x in scope.lines) if len(x) >= MIN_LINE]
        words = [x for x in dict.fromkeys(clean(x) for x in scope.keys) if len(x) > 1]
        hits = [_text(r, scope.kind, lines, words) for r in rows]
    return [h for h in hits if h]


def _history(db: Session, user: User, ids: list[uuid.UUID]) -> dict[uuid.UUID, bool]:
    """Jawaban terakhir siswa untuk tiap soal. Ujian yang belum dikumpulkan tidak ikut supaya hasilnya tidak bocor."""
    if not ids:
        return {}
    rows = db.execute(select(UserAnswer.question_id, UserAnswer.is_correct).outerjoin(ExamSession, ExamSession.id == UserAnswer.exam_session_id)
                      .where(UserAnswer.user_id == user.id, UserAnswer.question_id.in_(ids),
                             or_(ExamSession.id.is_(None), ExamSession.status != ExamStatus.IN_PROGRESS,
                                 ExamSession.mode.not_in([PracticeMode.EXAM, PracticeMode.MOCK])))
                      .order_by(UserAnswer.answered_at)).all()
    return {qid: bool(ok) for qid, ok in rows}


def _in_source(qid: uuid.UUID, seen: dict[uuid.UUID, bool], source: str) -> bool:
    return source == "all" or (source == "new" and qid not in seen) or (source == "wrong" and seen.get(qid) is False)


def _sample(hit: Hit) -> MaterialSample | None:
    if hit.sample is None:
        return None
    text, a, b = hit.sample
    if a < 0 or b > len(text):
        return None
    start, end = max(0, a - SAMPLE_SIDE), min(len(text), b + SAMPLE_SIDE)
    return MaterialSample(before=("…" if start else "") + text[start:a], hit=text[a:b], after=text[b:end] + ("…" if end < len(text) else ""))


def _unfinished(user: User, scope: MaterialScope):
    return select(ExamSession).where(
        ExamSession.user_id == user.id, ExamSession.status == ExamStatus.IN_PROGRESS,
        ExamSession.config["material"].astext == scope.material, ExamSession.config["exam"].astext == scope.exam)


def overview(db: Session, user: User, scope: MaterialScope) -> MaterialOverview:
    hits = _collect(db, user, scope)
    seen = _history(db, user, [h.row.id for h in hits])
    forms = [MaterialForm(key=f, all=len(own), new=sum(_in_source(h.row.id, seen, "new") for h in own),
                          wrong=sum(_in_source(h.row.id, seen, "wrong") for h in own))
             for f in FORMS[scope.kind] for own in [[h for h in hits if h.form == f]]]
    reasons = Counter(h.reason for h in hits)
    origins = []
    for reason in REASONS:
        if reasons[reason]:
            shown = next((s for h in hits if h.reason == reason and h.row.id in seen and (s := _sample(h))), None)
            origins.append(MaterialOrigin(key=reason, count=reasons[reason], sample=shown))
    # Latihan yang disusun dengan aturan lama bisa berisi soal yang jawabannya bukan materi ini, jadi tidak ditawarkan lagi
    s = db.scalar(_unfinished(user, scope).where(ExamSession.config["rule"].astext == str(RULE)).order_by(ExamSession.started_at.desc()).limit(1))
    answered = db.scalar(select(func.count()).select_from(UserAnswer).where(UserAnswer.exam_session_id == s.id)) if s else 0
    return MaterialOverview(forms=forms, origins=origins,
                            open=MaterialOpen(session_id=s.id, answered=answered or 0, total=s.total_questions) if s else None)


def _share(n: int, sizes: list[int]) -> list[int]:
    """Bagi n soal ke tiap bentuk sebanding dengan persediaannya. Sisanya ke bentuk dengan pecahan terbesar."""
    total = sum(sizes)
    n = min(n, total)
    if not total:
        return [0] * len(sizes)
    raw = [s * n / total for s in sizes]
    out = [int(x) for x in raw]
    for i in sorted(range(len(sizes)), key=lambda i: out[i] - raw[i])[:n - sum(out)]:
        out[i] += 1
    return out


def _mixed(groups: list[list[uuid.UUID]]) -> list[uuid.UUID]:
    """Selang-seling, supaya bentuk soalnya tercampur dari awal sampai akhir."""
    placed = [((i + 0.5) / len(g), n, qid) for n, g in enumerate(groups) for i, qid in enumerate(g)]
    return [qid for *_, qid in sorted(placed, key=lambda x: x[:2])]


def start(db: Session, user: User, body: MaterialStart) -> ExamSession:
    hits = _collect(db, user, body)
    if body.redo:
        wanted = set(body.redo)
        ids = [h.row.id for h in hits if h.row.id in wanted]
        random.shuffle(ids)
    else:
        seen = _history(db, user, [h.row.id for h in hits])
        hits = [h for h in hits if _in_source(h.row.id, seen, body.source)]
        levels = dict(db.execute(select(Question.id, question_level()).where(Question.id.in_([h.row.id for h in hits]))).all()) if hits else {}
        # Soal di level pelajaran didahulukan, lalu yang belum pernah dikerjakan
        rank = {h.row.id: (abs((levels.get(h.row.id) or body.level) - body.level), h.row.id in seen, random.random()) for h in hits}
        groups = [sorted((h.row.id for h in hits if h.form == f), key=lambda q: rank[q]) for f in FORMS[body.kind]]
        take = [min(body.mix.get(f, 0), len(g)) for f, g in zip(FORMS[body.kind], groups, strict=True)]
        if not body.mix:
            take = _share(body.count, [len(g) for g in groups])
        ids = _mixed([random.sample(g[:n], n) for g, n in zip(groups, take, strict=True)])
        # Soal dari bacaan yang sama dikerjakan berurutan
        passage = {h.row.id: h.row.passage_id for h in hits}
        first: dict[uuid.UUID, int] = {}
        for i, q in enumerate(ids):
            first.setdefault(passage[q] or q, i)
        ids.sort(key=lambda q: first[passage[q] or q])
    form_of = {h.row.id: h.form for h in hits}
    if not ids:
        raise _err(422, "no_questions", "Belum ada soal untuk materi ini dengan pilihan itu.")
    for old in db.scalars(_unfinished(user, body)):
        old.status, old.submitted_at = ExamStatus.ABANDONED, datetime.now(UTC)
    s = ExamSession(user_id=user.id, kind=ExamKind.PRACTICE, status=ExamStatus.IN_PROGRESS,
                    mode=PracticeMode.LEARNING if body.feedback == "each" else PracticeMode.EXAM,
                    config={"title": body.title, "source": "material", "rule": RULE, "material": body.material, "exam": body.exam, "redo": bool(body.redo),
                            "forms": [form_of[q] for q in ids],
                            "filters": {"categories": [CATEGORIES[body.kind][0].value], "level": body.level,
                                        "grammar_id": str(body.grammar_id) if body.grammar_id else None}},
                    total_questions=len(ids))
    return _store(db, user, s, ids)


def scores(db: Session, user: User, kind: str) -> list[MaterialScore]:
    """Nilai latihan terakhir tiap materi, untuk angka di roadmap. Mengulang yang salah tidak menimpanya."""
    material = ExamSession.config["material"].astext
    rows = db.scalars(select(ExamSession).distinct(material).where(
        ExamSession.user_id == user.id, ExamSession.status.in_([ExamStatus.SUBMITTED, ExamStatus.EXPIRED]),
        material.startswith(f"{kind}:", autoescape=True), ExamSession.config["redo"].astext != "true")
        .order_by(material, ExamSession.submitted_at.desc()))
    return [MaterialScore(material=s.config["material"], correct=s.correct_count or 0, total=s.total_questions, at=s.submitted_at) for s in rows]


# ------------------------------------------------------------------ drill pola

def _surface(pattern: str) -> str | None:
    """Nama pola yang bisa ditulis di bagian kosong: tanpa ～, dan tidak bercabang atau terpisah."""
    s = clean(re.sub(r"[〜~]", "～", pattern)).strip("～")
    s = re.sub(r"[(（][^)）]*[)）]", "", s)
    return s if s and not re.search(r"[～/／・A-Za-z+＋]", s) else None


def cloze(db: Session, user: User, gid: uuid.UUID, limit: int = 20) -> ClozeOut:
    """Contoh kalimat pola ini dengan polanya dikosongkan, jadi jawabannya selalu pola ini. Pola yang mirip hanya menjadi
    pilihan yang salah. Kalimat dan artinya dari Grammar Library."""
    d = grammar_service.detail(db, user, gid)
    g = grammar_service.get_visible(db, user, gid)
    others = list(db.scalars(select(GrammarPattern).where(
        grammar_service.visible(user), GrammarPattern.id != g.id, GrammarPattern.jlpt_level == g.jlpt_level).order_by(GrammarPattern.pattern)))
    near = [normalize(x.pattern) for x in [*d.related, *d.similar]]
    similar = list(db.scalars(select(GrammarPattern).where(
        grammar_service.visible(user), GrammarPattern.id != g.id, GrammarPattern.normalized.in_(near)).limit(4)))
    wrong = [s for name in [*(s.pattern for s in d.similar), *(x.pattern for x in similar)] if (s := _surface(name))]
    same = [x for x in others if x.category and x.category == g.category]
    spare = [s for x in [*same, *others] if (s := _surface(x.pattern))]
    finder = _finder(db, user, g)
    items = []
    for ex in d.examples if finder else []:
        text = clean(ex.ja)
        spans = finder.find(text)
        if not spans:
            continue
        a, b = spans[0]
        mark = text[a:b]
        pool = [*random.sample(names := list(dict.fromkeys(wrong)), len(names)), *random.sample(spare, len(spare))]
        picked = [s for s in dict.fromkeys(pool) if s != mark and s not in mark and mark not in s and not finder.find(s)][:3]
        if len(picked) < 2:
            continue
        options = [mark, *picked]
        random.shuffle(options)
        items.append(ClozeItem(before=text[:a], after=text[b:], options=options, answer=options.index(mark), pattern=g.pattern,
                               own=True, meaning_id=ex.id or None, meaning_en=ex.en or None, note_id=None))
    return ClozeOut(items=items[:limit])

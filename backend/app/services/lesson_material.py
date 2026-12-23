"""Pilihan materi per jenis di Add Material dan materi yang ditulis guru (docs/81).

Daftar selalu dari data yang sudah ada: Kanji Library, kosakata JLPT, bacaan dan soal di Question Bank, audio Choukai yang
sudah terbit. Yang belum ada ditulis guru menjadi LessonTopic. Pola kalimat punya pemilih sendiri (lesson_pattern.py), dan
pertemuan yang isinya ada di kode (Introduce to Japanese, JFT, berita Dokkai) ditambahkan di frontend."""
import re
import unicodedata
import uuid

from fastapi import HTTPException
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.ai.lesson_topic import CHARS, LESSON_TOPIC_VERSION, SYSTEM, LessonTopicDraft, topic_prompt
from app.models import (
    ChoukaiExam, ChoukaiQuestion, ChoukaiSection, ExplainerVideo, Kanji, LearningMaterial, LessonExplainer, LessonTopic, MediaFolder, Question,
    QuestionBankRecord, QuestionOption, User, Vocabulary,
)
from app.models.enums import Category
from app.schemas.explainer import LessonOut, MaterialChoice, MaterialList, TopicDraftOut, TopicIn, TopicOut, TopicSuggestIn
from app.services import audit
from app.services.explainer_service import _err, build_source
from app.services.learning_catalog_service import question_sources
from app.services.question_service import _escape_like, visible_clause

LIMIT = 200
READING = ("short", "mid", "long", "info")
LISTENING = {"task": "課題理解", "point": "ポイント理解", "gist": "概要理解", "utterance": "発話表現", "quick": "即時応答", "integrated": "統合理解"}
SITUATIONS = ("greeting", "shopping", "restaurant", "office", "hospital", "transport", "home", "phone", "school", "emergency", "other")
CATEGORIES: dict[str, tuple[str, ...]] = {"reading": READING, "listening": tuple(LISTENING), "conversation": SITUATIONS, "vocabulary": (), "kana": ()}
# Urutan Mondai 聴解 per level sesuai susunan soal JLPT
_MONDAI = {1: ("task", "point", "gist", "quick", "integrated"), 2: ("task", "point", "gist", "quick", "integrated"),
           3: ("task", "point", "gist", "utterance", "quick"), 4: ("task", "point", "utterance", "quick"), 5: ("task", "point", "utterance", "quick")}


def reading_type(chars: int, level: int | None, info: bool = False) -> str:
    """Perkiraan jenis bacaan dari jumlah huruf: jenis yang panjang patokannya paling dekat di level itu."""
    if info:
        return "info"
    at = 5 - (level or 3)
    return min(("short", "mid", "long"), key=lambda t: abs(CHARS[t][at] - chars))


def _short(text: str | None, n: int = 40) -> str:
    s = re.sub(r"\s+", " ", text or "").strip()
    return s if len(s) <= n else f"{s[:n]}…"


def _norm(title: str) -> str:
    return re.sub(r"[\s　]", "", unicodedata.normalize("NFKC", title)).lower()


# ------------------------------------------------------------------ daftar

def _topics(db: Session, program: str, kind: str, level: int | None) -> list[LessonTopic]:
    stmt = select(LessonTopic).where(LessonTopic.program == program, LessonTopic.kind == kind).order_by(LessonTopic.created_at.desc())
    return list(db.scalars(stmt if kind == "kana" else stmt.where(LessonTopic.jlpt_level == level)))


def _kanji(db: Session, level: int, q: str) -> tuple[list[MaterialChoice], int]:
    chars = re.findall(r"[\u3400-\u9fff々]", q)
    stmt = select(Kanji).where(Kanji.character.in_(chars) if chars else Kanji.jlpt_level == level)  # kanji yang ditulis dicari di semua level
    if q and not chars:
        like = f"%{_escape_like(q)}%"
        stmt = stmt.where(or_(Kanji.meaning_id.ilike(like), func.array_to_string(Kanji.meanings_en, " ").ilike(like),
                              func.array_to_string(Kanji.onyomi, " ").ilike(like), func.array_to_string(Kanji.kunyomi, " ").ilike(like)))
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = db.scalars(stmt.order_by(Kanji.position, Kanji.character).limit(LIMIT))
    return [MaterialChoice(key=f"kanji:{k.character}", label=k.character, detail=_short(k.meaning_id or ", ".join(k.meanings_en[:2])), group="library", level=k.jlpt_level) for k in rows], total


def _vocab(db: Session, level: int, q: str) -> tuple[list[MaterialChoice], int]:
    stmt = select(Vocabulary).where(Vocabulary.jlpt_level == level)
    order = [Vocabulary.freq_rank.nulls_last(), Vocabulary.lemma]
    if q:
        like = f"%{_escape_like(q)}%"
        stmt = stmt.where(or_(Vocabulary.lemma.ilike(like), Vocabulary.reading.ilike(like), Vocabulary.meaning_id.ilike(like),
                              func.array_to_string(Vocabulary.meanings_en, " ").ilike(like)))
        order.insert(0, case((or_(Vocabulary.lemma == q, Vocabulary.reading == q), 0), else_=1))
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    rows = db.scalars(stmt.order_by(*order).limit(LIMIT))
    return [MaterialChoice(key=f"vocab:{v.id}", label=v.lemma if v.lemma == v.reading else f"{v.lemma}（{v.reading}）",
                           detail=_short(v.meaning_id or ", ".join(v.meanings_en[:2])), group="library") for v in rows], total


def _passages(db: Session, user: User) -> list[Question]:
    """Soal 読解 yang punya bacaan, urut dokumen. Soal tanpa kunci ikut, supaya bacaannya tetap bisa dibahas."""
    return list(db.scalars(select(Question).where(Question.category == Category.READING, visible_clause(user.id))
                           .options(selectinload(Question.passage)).order_by(Question.created_at, Question.question_order, Question.code).limit(3000)))


def _levels(db: Session, rows: list[Question], sources: dict) -> dict[uuid.UUID, int]:
    """Level soal dari materi atau koleksi sumbernya, lalu dari foldernya. Soal tanpa level tidak ditebak."""
    ids = {sid for sid, _ in sources.values()}
    by_source = {i: lv for model in (LearningMaterial, QuestionBankRecord) for i, lv in db.execute(select(model.id, model.jlpt_level).where(model.id.in_(ids)))}
    by_folder = dict(db.execute(select(MediaFolder.id, MediaFolder.jlpt_level).where(MediaFolder.id.in_({q.folder_id for q in rows if q.folder_id}))).all())
    found = {q.id: by_source.get(sources[q.id][0] if q.id in sources else None) or by_folder.get(q.folder_id) for q in rows}
    return {i: lv for i, lv in found.items() if lv}


def _reading(db: Session, user: User, level: int) -> list[MaterialChoice]:
    rows = _passages(db, user)
    sources = question_sources(db, rows)
    levels = _levels(db, rows, sources)
    groups: dict[str, list[Question]] = {}
    for q in rows:
        text = q.effective_passage_ja
        if not text:
            continue
        shared = q.passage is not None and q.passage.deleted_at is None and q.passage.passage_text
        groups.setdefault(f"passage:{q.passage_id}" if shared else f"text:{text}", []).append(q)
    out = []
    for key, qs in groups.items():
        text = qs[0].effective_passage_ja
        lv = (qs[0].passage.jlpt_level if key.startswith("passage:") else None) or next((levels[q.id] for q in qs if q.id in levels), None)
        if lv is not None and lv != level:
            continue
        title = qs[0].passage.title if key.startswith("passage:") else None
        kind = reading_type(len(re.sub(r"\s", "", text)), level, any(q.question_type == "info_retrieval" for q in qs))
        # Bacaan milik satu soal (data lama) dibahas lewat soalnya
        out.append(MaterialChoice(key=key if key.startswith("passage:") else f"question:{qs[0].id}", label=_short(title or text), category=kind,
                                  level=lv, questions=len(qs), group="bank", source=next((sources[q.id][1] for q in qs if q.id in sources), None)))
    return out


def _listening(db: Session, user: User, level: int) -> list[MaterialChoice]:
    stmt = (select(ChoukaiQuestion, ChoukaiSection.mondai_number, ChoukaiExam)
            .join(ChoukaiSection, ChoukaiSection.id == ChoukaiQuestion.section_id).join(ChoukaiExam, ChoukaiExam.id == ChoukaiQuestion.exam_id)
            .where(ChoukaiExam.status == "published", ChoukaiExam.jlpt_level == level,
                   # Hanya soal yang sudah ada di Question Bank dan berkunci, karena pembahasannya memakai kunci itu
                   select(Question.id).join(QuestionOption, QuestionOption.question_id == Question.id)
                   .where(Question.choukai_question_id == ChoukaiQuestion.id, QuestionOption.is_correct, visible_clause(user.id)).exists())
            .order_by(ChoukaiExam.created_at.desc(), ChoukaiSection.mondai_number, ChoukaiQuestion.question_number, ChoukaiQuestion.sub_number))
    out = []
    for q, mondai, exam in db.execute(stmt):
        kinds = _MONDAI[level]
        sub = f" 質問{q.sub_number}" if q.sub_number else ""
        out.append(MaterialChoice(key=f"choukai:{q.id}", label=f"問題{mondai} {q.question_number}番{sub}", detail=_short(q.question_text), questions=1,
                                  category=kinds[mondai - 1] if mondai <= len(kinds) else None, group="exam", source=exam.title))
    return out


def choices(db: Session, user: User, program: str, kind: str, level: int, category: str | None, q: str) -> MaterialList:
    q = q.strip()
    own = [] if kind == "kanji" else [
        MaterialChoice(key=f"topic:{t.id}", label=t.title, detail=_short(t.meaning_id), category=t.category, group="topic", empty=is_empty(t))
        for t in _topics(db, program, kind, level)]
    found, total = [], 0
    if kind == "kanji":
        found, total = _kanji(db, level, q)
    elif kind == "vocabulary":
        found, total = _vocab(db, level, q)
        own = [c for c in own if not q or q.lower() in f"{c.label} {c.detail}".lower()]
    elif program == "jlpt" and kind == "reading":
        found = _reading(db, user, level)
    elif program == "jlpt" and kind == "listening":
        found = _listening(db, user, level)
    items = own + found
    if category:
        items = [c for c in items if c.category == category]
    return MaterialList(items=items, total=len(own) + total if kind in ("kanji", "vocabulary") else len(items))


# ------------------------------------------------------------------ materi tulisan guru

def is_empty(t: LessonTopic) -> bool:
    return not (t.text_ja or t.items)


def get(db: Session, tid: uuid.UUID) -> LessonTopic:
    t = db.get(LessonTopic, tid)
    if t is None:
        raise _err(404, "not_found", "Materi tidak ditemukan")
    return t


def out(t: LessonTopic, created: bool = False) -> TopicOut:
    return TopicOut(key=f"topic:{t.id}", id=t.id, created=created, kind=t.kind, program=t.program, jlpt_level=t.jlpt_level, category=t.category, title=t.title,
                    meaning_id=t.meaning_id, meaning_en=t.meaning_en, text_ja=t.text_ja, translation_id=t.translation_id,
                    translation_en=t.translation_en, items=t.items, ai_fields=t.ai_fields)


def _check(body: TopicSuggestIn) -> None:
    if not _norm(body.title):
        raise _err(422, "invalid_title", "Judul materi tidak boleh kosong")
    if (body.kind == "kana") != (body.program == "foundation"):
        raise _err(422, "invalid_kind", "Jenis materi ini tidak ada di program yang dipilih")
    if body.kind != "kana" and body.jlpt_level is None:
        raise _err(422, "level_required", "Pilih level materi")
    if body.category and body.category not in CATEGORIES[body.kind]:
        raise _err(422, "invalid_category", "Jenis khusus tidak dikenali")


def _same(db: Session, body: TopicSuggestIn) -> LessonTopic | None:
    return next((t for t in _topics(db, body.program, body.kind, body.jlpt_level) if _norm(t.title) == _norm(body.title)), None)


def _apply(t: LessonTopic, body: TopicIn) -> None:
    for f in ("category", "meaning_id", "meaning_en", "text_ja", "translation_id", "translation_en"):
        setattr(t, f, getattr(body, f))
    t.title = body.title.strip()
    t.items = [i.model_dump() for i in body.items]
    t.ai_fields = [f for f in body.ai_fields if f in LessonTopicDraft.model_fields and getattr(body, f)]


def save(db: Session, user: User, body: TopicIn) -> TopicOut:
    _check(body)
    if old := _same(db, body):
        return out(old)  # sudah ada: dipakai, tidak ditimpa
    t = LessonTopic(kind=body.kind, program=body.program, jlpt_level=None if body.kind == "kana" else body.jlpt_level, created_by=user.id)
    _apply(t, body)
    if is_empty(t) and not body.from_video:
        raise _err(422, "content_required", "Isi teks Jepang atau minimal satu kata atau kalimat")
    db.add(t)
    db.flush()
    audit.record(db, "lesson_topic.created", user.id, "lesson_topic", str(t.id), meta={"kind": t.kind, "program": t.program, "level": t.jlpt_level})
    return out(t, True)


def edit(db: Session, user: User, tid: uuid.UUID, body: TopicIn) -> TopicOut:
    t = get(db, tid)
    if (body.kind, body.program) != (t.kind, t.program):
        raise _err(422, "invalid_kind", "Jenis dan program materi tidak bisa diubah")
    _check(body)
    dup = _same(db, body)
    if dup is not None and dup.id != t.id:
        raise _err(409, "duplicate", f"Materi {dup.title} sudah ada")
    _apply(t, body)
    if is_empty(t) and not body.from_video:
        raise _err(422, "content_required", "Isi teks Jepang atau minimal satu kata atau kalimat")
    db.flush()
    audit.record(db, "lesson_topic.edited", user.id, "lesson_topic", str(t.id))
    return out(t)


def delete(db: Session, user: User, tid: uuid.UUID) -> None:
    t = get(db, tid)
    for model in (LessonExplainer, ExplainerVideo):
        if db.scalar(select(model.id).where(model.target_key == f"topic:{tid}", model.status != "archived").limit(1)):
            raise _err(409, "in_use", "Materi ini masih punya naskah atau video. Hapus naskah dan videonya dulu.")
    db.delete(t)
    audit.record(db, "lesson_topic.deleted", user.id, "lesson_topic", str(tid))


def level_label(program: str, level: int | None) -> str | None:
    if level is None:
        return None
    return f"JFT {'A1' if level == 5 else 'A2'}" if program == "jft" else f"N{level}"


def suggest(db: Session, user: User, body: TopicSuggestIn) -> TopicDraftOut:
    """Draf dari AI, belum disimpan. Guru memeriksa dan boleh mengubah semuanya."""
    from app.services.ai_service import _call, ensure_ai
    _check(body)
    ensure_ai(db, user)
    at = 5 - (body.jlpt_level or 5)
    label = {"short": "短文", "mid": "中文", "long": "長文", "info": "情報検索 (pengumuman, jadwal, atau brosur)"} | LISTENING
    prompt = topic_prompt(kind=body.kind, title=body.title.strip(), level=level_label(body.program, body.jlpt_level) or "", chars=CHARS[body.category if body.kind == "reading" and body.category else "mid"][at],
                          category=label.get(body.category or "", body.category or ""), request=body.request.strip())
    res, _ = _call(db, user, system=SYSTEM, content=prompt, schema=LessonTopicDraft, prompt_version=LESSON_TOPIC_VERSION, purpose="lesson_topic")
    if not (res.text_ja.strip() or any(i.ja.strip() for i in res.items)):
        raise _err(502, "ai_empty", "AI tidak mengembalikan isi untuk materi ini. Coba lagi.")
    draft = {f: getattr(res, f).strip() for f in ("meaning_id", "meaning_en", "text_ja", "translation_id", "translation_en")}
    items = [i.model_dump() for i in res.items if i.ja.strip()][:12]
    return TopicDraftOut(**draft, items=items, ai_fields=[f for f, v in {**draft, "items": items}.items() if v])


def take(t: LessonTopic, d: TopicDraftOut) -> None:
    """Kolom yang masih kosong diisi draf AI, tulisan guru tidak diubah."""
    taken = [f for f in LessonTopicDraft.model_fields if not getattr(t, f) and getattr(d, f)]
    for f in taken:
        setattr(t, f, [i.model_dump() for i in d.items] if f == "items" else getattr(d, f))
    t.ai_fields = sorted({*t.ai_fields, *taken})


# ------------------------------------------------------------------ siswa

def lessons(db: Session, user: User, program: str | None, kinds: list[str]) -> list[LessonOut]:
    """Materi tulisan guru dan kata yang sudah punya pembahasan tayang. Sumber lain tampil di halaman kelasnya sendiri."""
    from app.services import explainer_service, explainer_video
    keys = set()
    for model in (LessonExplainer, ExplainerVideo):
        keys |= set(db.scalars(select(model.target_key).where(model.status == "approved", or_(model.target_key.startswith("topic:"), model.target_key.startswith("vocab:")))))
    if not keys:
        return []
    ordered = sorted(keys)
    live = {x.key for x in explainer_service.published(db, ordered)} | {x.key for x in explainer_video.published(db, ordered)}
    found = []
    for key in live:
        kind, _, ref = key.partition(":")
        row = db.get(LessonTopic if kind == "topic" else Vocabulary, uuid.UUID(ref))
        if row is None:
            continue
        what, prog = (row.kind, row.program) if kind == "topic" else ("vocabulary", "jlpt")
        if (program and prog != program) or (kinds and what not in kinds):
            continue
        try:
            source = build_source(db, user, key, allow_empty=True)
        except HTTPException:
            continue
        found.append((row.created_at, LessonOut(key=key, kind=what, program=prog, level=level_label(prog, row.jlpt_level), category=getattr(row, "category", None) if kind == "topic" else None, source=source)))
    return [x for _, x in sorted(found, key=lambda p: p[0], reverse=True)]

"""Soal dalam bahasa siswa (docs/208): terjemahan kalimat dan pembahasannya dibuat sekali oleh akun official, lalu dipakai semua siswa.

Hasilnya disimpan lewat services/ai_store.py dengan sidik jari teksnya. Siswa membacanya dengan teks yang sama, jadi tidak ada AI
yang dipanggil di kelas, dan pembahasan yang diubah otomatis dianggap belum diterjemahkan."""
import json
import re
import uuid

import sqlalchemy as sa
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session, selectinload

from app.ai.question_lang import NOTES_SYSTEM, QUESTION_NOTES_PROMPT_VERSION, QuestionNotes
from app.ai.study_reader import LANG_NAME, READER_TRANSLATE_PROMPT_VERSION
from app.models import AITextResult, Question, QuestionExplanation, User
from app.models.enums import Category, ExplanationKind
from app.services import ai_store, audio_script, audit, study_reader

NOTES = "question_notes"
STEP = 3            # soal per permintaan, supaya satu permintaan tidak melewati batas waktu server
MAX_NOTE = 8000


class Notes(BaseModel):
    """Pembahasan satu soal. options = catatan tiap pilihan menurut urutannya, "" = tidak ada."""
    why: str = Field(default="", max_length=MAX_NOTE)
    meaning: str = Field(default="", max_length=MAX_NOTE)
    points: list[str] = Field(default=[], max_length=8)
    options: list[str] = Field(default=[], max_length=6)

    def parts(self) -> list[str]:
        return [self.why, self.meaning, json.dumps(self.points, ensure_ascii=False), json.dumps(self.options, ensure_ascii=False)]

    def empty(self) -> bool:
        return not (self.why.strip() or self.meaning.strip() or any(self.points) or any(self.options))


def _notes_key(lang: str, n: Notes) -> str:
    return ai_store.fingerprint(NOTES, QUESTION_NOTES_PROMPT_VERSION, lang, n.parts())


def stored(db: Session, lang: str, items: list[Notes]) -> list[Notes | None]:
    """Yang sudah diterjemahkan untuk pembahasan berbahasa Indonesia ini. Tidak pernah memanggil AI."""
    if lang == "id":
        return [None] * len(items)
    keys = [None if n.empty() else _notes_key(lang, n) for n in items]
    found = dict(db.execute(sa.select(AITextResult.key, AITextResult.content).where(AITextResult.key.in_([k for k in keys if k]))).all())
    return [Notes(**found[k]) if k in found else None for k in keys]


_BREAK = re.compile(r"\s*\n\s*")


def said(db: Session, q: Question, lang: str) -> dict[str, str]:
    """コツ dan catatan pilihan satu soal: teks Indonesia ke terjemahannya yang tersimpan. Kosong = belum disiapkan."""
    src = _sources(db, [q])[q.id]
    got = stored(db, lang, [src])[0]
    if got is None or len(got.points) != len(src.points) or len(got.options) != len(src.options):
        return {}
    return {a: b for a, b in [*zip(src.points, got.points, strict=True), *zip(src.options, got.options, strict=True)] if a and b}


def _rows(text: str | None) -> list[str]:
    return [x for x in (text or "").replace("\r\n", "\n").split("\n") if x.strip()]


def _texts(q: Question, script: str = "") -> list[str]:
    """Teks soal persis seperti yang diminta Ruang Belajar dan Persiapan (useLines): bacaan, soal, lalu pilihannya."""
    tail = _rows(q.stem_ja) + [_BREAK.sub(" ", o.text_ja) for o in sorted(q.options, key=lambda o: o.position)]
    passage = _rows(script or q.effective_passage_ja)
    out = ["\n".join(passage + tail)]
    if q.category == Category.LISTENING and passage:
        out.append("\n".join(tail))         # sebelum dijawab naskahnya belum ikut
    return [t[: study_reader.MAX_TEXT] for t in out]


def _line_key(lang: str, text: str) -> str:
    return ai_store.fingerprint("reader_translate", READER_TRANSLATE_PROMPT_VERSION, lang, [s["ja"] for s in study_reader.split_sentences(text)])


class Source(Notes):
    """script = naskah 聴解 yang tertulis di dalam penjelasannya (docs/210), sudah dikeluarkan dari why."""
    script: str = ""


def _sources(db: Session, qs: list[Question]) -> dict[uuid.UUID, Source]:
    out: dict[uuid.UUID, dict] = {q.id: {} for q in qs}
    for e in db.scalars(sa.select(QuestionExplanation).where(
            QuestionExplanation.question_id.in_(list(out)), QuestionExplanation.language == "id", QuestionExplanation.kind.in_(
                [ExplanationKind.CORRECT_ANSWER, ExplanationKind.TRANSLATION_ID, ExplanationKind.DISTRACTORS, ExplanationKind.EXAM_STRATEGY]))):
        c, o = e.content or {}, out[e.question_id]
        if e.kind in (ExplanationKind.CORRECT_ANSWER, ExplanationKind.TRANSLATION_ID):
            if isinstance(c.get("text"), str):
                o["why" if e.kind == ExplanationKind.CORRECT_ANSWER else "meaning"] = c["text"]
        elif c.get("stale"):
            continue        # ditulis untuk isi soal yang sudah berubah, sama dengan yang dibaca siswa (practice_service)
        elif e.kind == ExplanationKind.EXAM_STRATEGY:
            o["points"] = [x for x in c.get("key_points") or [] if x]
        else:
            o["notes"] = {n["position"]: n["note_id"] for n in c.get("options") or [] if n.get("note_id")}
    notes = {}
    for q in qs:
        o = out[q.id]
        by = o.get("notes") or {}
        said, why = audio_script.heard(q.category == Category.LISTENING, q.effective_passage_ja, o.get("why"))
        notes[q.id] = Source(script="" if q.effective_passage_ja else said or "", why=(why or "")[:MAX_NOTE], meaning=(o.get("meaning") or "")[:MAX_NOTE], points=(o.get("points") or [])[:8],
                            options=[by.get(x.position, "") for x in sorted(q.options, key=lambda x: x.position)][:6] if by else [])
    return notes


def _keys(q: Question, n: Source, lang: str) -> list[str]:
    keys = [_line_key(lang, t) for t in _texts(q, n.script)]
    if lang != "id" and not n.empty():
        keys.append(_notes_key(lang, n))
    return keys


def _questions(db: Session, qids: list[uuid.UUID]) -> list[Question]:
    by = {q.id: q for q in db.scalars(sa.select(Question).where(Question.id.in_(qids)).options(selectinload(Question.options)))}
    return [by[i] for i in qids if i in by]


class LangState(BaseModel):
    lang: str
    ready: int


class LangStatus(BaseModel):
    total: int
    chars: int          # huruf yang diterjemahkan untuk satu bahasa, dasar perkiraan biaya
    langs: list[LangState]


def status(db: Session, qids: list[uuid.UUID]) -> LangStatus:
    qs = _questions(db, qids)
    src = _sources(db, qs)
    keys = {(lang, q.id): _keys(q, src[q.id], lang) for lang in LANG_NAME for q in qs}
    have = ai_store.have(db, [k for ks in keys.values() for k in ks])
    chars = sum(len(t) for q in qs for t in _texts(q, src[q.id].script)) + sum(len(p) for q in qs for p in src[q.id].parts())
    return LangStatus(total=len(qs), chars=chars,
                      langs=[LangState(lang=lang, ready=sum(all(k in have for k in keys[lang, q.id]) for q in qs)) for lang in LANG_NAME])


def _translate_notes(db: Session, n: Notes, lang: str) -> None:
    def make():
        from app.services.ai_service import _call
        body = json.dumps({"why": n.why, "meaning": n.meaning, "points": n.points, "options": n.options}, ensure_ascii=False)
        res, usage = _call(db, None, system=NOTES_SYSTEM, content=f"Bahasa target: {LANG_NAME[lang]}\n<notes>\n{body}\n</notes>",
                           schema=QuestionNotes, prompt_version=QUESTION_NOTES_PROMPT_VERSION, purpose="question_notes")
        out = Notes(why=res.why.strip()[:MAX_NOTE], meaning=res.meaning.strip()[:MAX_NOTE], points=[x.strip() for x in res.points][:8],
                    options=[x.strip() for x in res.options][:6])
        # Jumlah berbeda atau ada yang hilang = bisa menempel ke pilihan yang salah, jangan disimpan
        whole = (len(out.points) == len(n.points) and len(out.options) == len(n.options) and bool(out.why) == bool(n.why.strip())
                 and bool(out.meaning) == bool(n.meaning.strip()) and all(bool(a) == bool(b) for a, b in zip(out.options, n.options, strict=True))
                 and all(out.points))
        return out.model_dump(), usage.model, whole

    ai_store.once(db, NOTES, QUESTION_NOTES_PROMPT_VERSION, lang, n.parts(), make)


def make(db: Session, admin: User, qids: list[uuid.UUID], lang: str, step: int = STEP) -> LangState:
    """Terjemahkan beberapa soal berikutnya ke satu bahasa. Dipanggil berulang oleh halaman sampai semuanya siap."""
    qs = _questions(db, qids)
    src = _sources(db, qs)
    keys = {q.id: _keys(q, src[q.id], lang) for q in qs}
    have = ai_store.have(db, [k for ks in keys.values() for k in ks])
    todo = [q for q in qs if not all(k in have for k in keys[q.id])][:step]
    for q in todo:
        for t in _texts(q, src[q.id].script):
            study_reader.reader(db, None, text=t, translate=True, lang=lang)
        if lang != "id" and not src[q.id].empty():
            _translate_notes(db, src[q.id], lang)
    if todo:
        audit.record(db, "question_lang.made", admin.id, "question", None, meta={"lang": lang, "questions": [str(q.id) for q in todo]})
    db.flush()
    have = ai_store.have(db, [k for ks in keys.values() for k in ks])
    return LangState(lang=lang, ready=sum(all(k in have for k in keys[q.id]) for q in qs))

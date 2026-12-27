"""Buku kurikulum tata bahasa (文法 N4, N3, N2, dan N1) di dalam MANABI (docs/144, docs/146, docs/150, docs/157). Isi bukunya dibaca di halaman Kurikulum lewat curriculum_book,
sedangkan berkas `guru.json` di paket yang sama mengisi tiga tempat saat paketnya diunggah akun official:

- Grammar Library: pola yang belum ada dibuat, kolom yang masih kosong diisi. Tulisan yang sudah ada tidak pernah ditimpa.
- Tambah Materi > Soal dan kuis: satu draf per minggu. Terbit hanya setelah akun official menandainya sudah diperiksa.
- Tambah Materi > Video Sensei: naskah siap pakai, diambil saat polanya dipilih.

Kunci soal tercetak di buku, jadi soalnya tidak dipakai di simulasi (`not_printed`)."""
import json
import uuid

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.quiz import KINDS
from app.models import ExplainerVideo, GrammarPattern, LessonExplainer, Question, QuizDraft, User
from app.models.enums import ContentOrigin, GrammarLevelSource, VerificationStatus
from app.models.question_bank import QuestionBankRecordQuestion
from app.schemas.grammar import GrammarDraft
from app.schemas.quiz import MAX_BOOK_ITEMS, KeyCheck
from app.services import grammar_catalog
from app.services import grammar_service as gs

BOOKS = {"bunpou-n4": 4, "bunpou-n3": 3, "bunpou-n2": 2, "bunpou-n1": 1}  # slug dan level polanya
FILE = "guru.json"
FORMAT = "manabi-grammar/1"


class BookLesson(BaseModel):
    n: int
    week: int
    draft: GrammarDraft


class BookQuestion(BaseModel):
    id: str = Field(pattern=r"^[a-z0-9-]{1,24}$")
    n: int = Field(description="Nomor pola di buku, 0 = soal campuran")
    kind: str
    passage_ja: str = ""
    stem_ja: str
    options: list[str] = Field(min_length=4, max_length=4)
    answer: int = Field(ge=1, le=4)
    order: list[int] = []
    translation_id: str
    explanation_id: str
    key_point: str = ""


class BookWeek(BaseModel):
    n: int
    title: str
    questions: list[BookQuestion] = Field(max_length=MAX_BOOK_ITEMS)


class BookScript(BaseModel):
    style: str = Field(max_length=60)
    lines: list[str] = Field(min_length=3, max_length=40)


class GrammarBook(BaseModel):
    model_config = ConfigDict(extra="ignore")
    format: str
    patterns: list[BookLesson] = Field(min_length=1, max_length=300)
    weeks: list[BookWeek]
    scripts: dict[int, BookScript] = {}


def parse(raw: bytes) -> GrammarBook:
    """ValueError bila isinya tidak lengkap (pydantic dan json sama-sama turunannya)."""
    b = GrammarBook.model_validate_json(raw)
    known = {p.n for p in b.patterns}
    if b.format != FORMAT or len(known) != len(b.patterns) or not {q.n for w in b.weeks for q in w.questions} <= known | {0} or not set(b.scripts) <= known:
        raise ValueError("guru.json tidak lengkap")
    if any(q.kind not in KINDS for w in b.weeks for q in w.questions):
        raise ValueError("jenis soal tidak dikenal")
    return b


# ---------- Grammar Library ----------
def _keys(name: str) -> set[str]:
    """Bentuk nama yang dianggap pola yang sama, termasuk tulisan lain di daftar pola."""
    key = gs.normalize(name)
    return next((set(e.keys) for e in grammar_catalog.entries() if key in e.keys), {key})


def _pattern(db: Session, d: GrammarDraft, level: int) -> GrammarPattern:
    g = db.scalar(select(GrammarPattern).where(GrammarPattern.owner_id.is_(None), GrammarPattern.normalized.in_(_keys(d.pattern)))
                  .order_by(GrammarPattern.normalized != gs.normalize(d.pattern), GrammarPattern.jlpt_level, GrammarPattern.code).limit(1))
    if g is None:
        g = GrammarPattern(owner_id=None, jlpt_level=level, level_source=GrammarLevelSource.USER, level_needs_review=False, origin=ContentOrigin.AI_GENERATED,
                           verification_status=VerificationStatus.VERIFIED, sources=[], meaning_id="", formation="", reading="")
        gs.apply_draft(g, d)
        g.reading = g.reading or gs.example_reading(g.pattern) or g.pattern
        g.field_origin = gs.origins_for(d, list(gs.DRAFT_FIELDS))
        db.add(g)
        db.flush()
        return g
    taken = [f for f in gs.DRAFT_TEXT_FIELDS if not getattr(g, f, None) and getattr(d, f, None)]
    for f in taken:
        setattr(g, f, getattr(d, f))
    if not g.examples and d.examples:
        g.examples = gs.store_examples(d.examples)
        taken.append("examples")
    if not g.similar and d.similar:
        g.similar = [s.model_dump() for s in d.similar]
        taken.append("similar")
    if taken:
        g.field_origin = {**(g.field_origin or {}), **dict.fromkeys(taken, "ai_generated")}
    if gs.is_draft(g) and g.meaning_id:  # pola yang menunggu isi dari video sekarang punya materi yang disetujui
        g.verification_status = VerificationStatus.VERIFIED
    return g


# ---------- soal ----------
_ASKED = ("kind", "passage_ja", "stem_ja", "options", "answer")


def _item(q: BookQuestion, grammar_id: str | None) -> dict:
    return {"id": q.id, "kind": q.kind, "prompt_ja": KINDS[q.kind].prompt, "passage_ja": q.passage_ja, "stem_ja": q.stem_ja, "target_text": "",
            "options": q.options, "answer": q.answer, "order": q.order, "translation_id": q.translation_id, "explanation_id": q.explanation_id,
            "option_notes": [""] * len(q.options), "key_point": q.key_point, "by_ai": True, "edited": False, "checked": False,
            "key_check": KeyCheck().model_dump(), "audio": None, "question_id": None, "grammar_id": grammar_id}


def _merge(old: list[dict], new: list[dict]) -> list[dict]:
    """Soal yang sudah terbit atau diubah guru tidak disentuh. Tanda periksa hanya bertahan bila soalnya tidak berubah."""
    have, out = {x["id"]: x for x in old}, []
    for x in new:
        was = have.pop(x["id"], None)
        if was and (was.get("question_id") or was["edited"]):
            out.append(was)
        elif was and all(was[k] == x[k] for k in _ASKED):
            out.append({**x, "checked": was["checked"], "key_check": was["key_check"]})
        else:
            out.append(x)
    return out + [x for x in have.values() if x.get("question_id") or x["edited"]]


def _quiz(db: Session, user: User, slug: str, w: BookWeek, ids: dict[int, str]) -> None:
    key, level = f"{slug}:{w.n}", BOOKS[slug]
    items = [_item(q, ids.get(q.n)) for q in w.questions]
    d = db.scalar(select(QuizDraft).where(QuizDraft.book_key == key).with_for_update())
    if d is None:
        db.add(QuizDraft(book_key=key, created_by=user.id, title=f"Buku 文法 N{level}, minggu {w.n}: {w.title}"[:120], exam="jlpt", jlpt_level=level, category="grammar",
                         kinds=list(dict.fromkeys(q.kind for q in w.questions)), topic="", source_text="", difficulty=3, status="draft", wanted=len(items), items=items))
    else:
        d.items = _merge(d.items, items)


def not_printed():
    """Syarat SQL: soal ini bukan soal buku. Kuncinya tercetak, jadi simulasi tidak boleh memakainya."""
    return Question.id.not_in(select(QuestionBankRecordQuestion.question_id).join(QuizDraft, QuizDraft.record_id == QuestionBankRecordQuestion.record_id)
                              .where(QuizDraft.book_key.is_not(None)))


def sync(db: Session, user: User, slug: str, b: GrammarBook) -> list[dict]:
    """Dipanggil saat paket diunggah. Mengembalikan urutan pola di buku beserta pasangannya di Grammar Library."""
    ids = {p.n: str(_pattern(db, p.draft, BOOKS[slug]).id) for p in b.patterns}
    for w in b.weeks:
        if w.questions:
            _quiz(db, user, slug, w, ids)
    db.flush()
    return [{"n": p.n, "week": p.week, "grammar_id": ids[p.n]} for p in b.patterns]


# ---------- naskah video siap pakai ----------
def grammar_ids(db: Session, level: int) -> set[uuid.UUID]:
    """Pola yang ada di buku level itu, termasuk yang di Grammar Library tercatat di level lain."""
    from app.services import curriculum_book
    return {uuid.UUID(p["grammar_id"]) for slug, n in BOOKS.items() if n == level for p in curriculum_book.patterns(curriculum_book.live(db, slug))}


def script_of(db: Session, key: str) -> BookScript | None:
    """Naskah buku untuk satu pola, kunci materinya `grammar:<id>`."""
    from app.services import curriculum_book
    kind, _, ref = key.partition(":")
    for slug in BOOKS if kind == "grammar" else ():
        book = curriculum_book.live(db, slug)
        n = next((str(p["n"]) for p in curriculum_book.patterns(book) if p["grammar_id"] == ref), None)
        if n and (found := json.loads(curriculum_book.read(book, FILE)).get("scripts", {}).get(n)):
            return BookScript.model_validate(found)
    return None


_MADE = ExplainerVideo.status.not_in(("draft", "failed", "archived"))


def has_video(db: Session, key: str) -> bool:
    return db.scalar(select(ExplainerVideo.id).where(ExplainerVideo.target_key == key, _MADE).limit(1)) is not None


def with_video(db: Session) -> set[uuid.UUID]:
    """Pola yang sudah punya video Sensei atau papan bersuara yang tayang. Tetap ada di kelas walau tidak ada di buku (docs/147)."""
    keys = db.scalars(select(ExplainerVideo.target_key).where(_MADE, ExplainerVideo.target_key.startswith("grammar:"))
                      .union(select(LessonExplainer.target_key).where(LessonExplainer.status == "approved", LessonExplainer.target_key.startswith("grammar:"))))
    return {uuid.UUID(k.partition(":")[2]) for k in keys}

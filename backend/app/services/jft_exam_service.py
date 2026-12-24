"""Simulasi JFT-Basic di Smart Exam Room (docs/104): empat bagian, satu waktu bersama 60 menit.

Bentuknya mengikuti keterangan resmi https://www.jpf.go.jp/jft-basic/e/about/index.html dan halaman FAQ-nya: sekitar 50
soal, empat bagian sekitar 12 soal, tanpa jatah waktu per bagian, bagian yang sudah ditinggalkan tidak bisa dibuka lagi,
dan audio menyimak paling banyak dua kali. Skor resmi (10 sampai 250) memakai penyetaraan antar set, jadi di sini hasilnya
hanya persentase benar per bagian dan tidak pernah disebut skor atau kelulusan.

Soalnya hanya dari buku atau paket yang sudah ditayangkan admin (exam_books.published_at).
"""
import uuid

from sqlalchemy import exists, func, or_, select
from sqlalchemy.orm import Session

from app.models import ExamBook, ExamSession, ExamSessionQuestion, Question, QuestionOption, User, UserAnswer
from app.models.enums import AnswerOrigin, Category, ExamKind, ExamStatus, PracticeMode, VerificationStatus
from app.schemas.practice import JftAvailabilityOut, JftBookOut, JftCreate
from app.services import audit
from app.services.mock_exam_service import VERSION
from app.services.practice_service import _breakdown, _err

PROGRAM = "jft"
MINUTES = 60
PER_SECTION = 12
MINIMUM = 4          # paling sedikit satu soal per bagian secara keseluruhan, supaya simulasinya punya arti
MAX_BOOK = 80        # paket sampai sebanyak ini dikerjakan utuh, buku besar selalu diacak per bagian
SECTIONS = [
    ("script_vocabulary", "文字と語彙", (Category.KANJI, Category.VOCABULARY)),
    ("conversation_expression", "会話と表現", (Category.GRAMMAR,)),
    ("listening", "聴解", (Category.LISTENING,)),
    ("reading", "読解", (Category.READING,)),
]
SECTION_OF = {c: key for key, _, cats in SECTIONS for c in cats}
NOTE = "Persentase benar dari latihan ini, bukan skor resmi JFT-Basic."


def usable(published: bool = True, sure: bool = True) -> list:
    """Syarat soal yang bisa dinilai di simulasi: kunci sudah dipastikan (sure), dan soal menyimak punya audio."""
    shown = [Question.exam_book_id.in_(select(ExamBook.id).where(ExamBook.published_at.is_not(None)))] if published else []
    return [
        Question.exam_program == PROGRAM, Question.deleted_at.is_(None),
        *shown,
        Question.verification_status != VerificationStatus.REJECTED,
        *([Question.answer_origin.in_([AnswerOrigin.SOURCE_DOCUMENT, AnswerOrigin.USER_VERIFIED])] if sure else []),
        or_(Question.category != Category.LISTENING, Question.audio_asset_id.is_not(None)),
        exists().where(QuestionOption.question_id == Question.id, QuestionOption.is_correct.is_(True)),
    ]


def availability(db: Session) -> JftAvailabilityOut:
    by = dict.fromkeys((key for key, _, _ in SECTIONS), 0)
    for cat, n in db.execute(select(Question.category, func.count()).where(*usable()).group_by(Question.category)):
        by[SECTION_OF[cat]] += n
    books = db.execute(select(ExamBook, func.count(Question.id)).join(Question, Question.exam_book_id == ExamBook.id)
                       .where(*usable()).group_by(ExamBook.id).order_by(ExamBook.published_at)).all()
    return JftAvailabilityOut(minutes=MINUTES, minimum=MINIMUM, by_section=by, per_section=PER_SECTION, total=sum(by.values()),
                              books=[JftBookOut(id=b.id, title=b.title, kind=b.kind, questions=n) for b, n in books])


def _pick(db: Session, user: User, body: JftCreate) -> tuple[list[tuple[uuid.UUID, str]], str]:
    conds, title = usable(), "Simulasi JFT-Basic"
    whole = False
    if body.book_id is not None:
        book = db.get(ExamBook, body.book_id)
        if book is None or book.published_at is None:
            raise _err(404, "book_not_found", "Paket soal ini tidak tersedia")
        conds.append(Question.exam_book_id == book.id)
        title = book.title
        whole = (db.scalar(select(func.count()).select_from(Question).where(*conds)) or 0) <= MAX_BOOK
    order = [Question.exam_order.nulls_last(), Question.source_page, Question.created_at]
    picked: list[tuple[uuid.UUID, str]] = []
    for key, _, cats in SECTIONS:
        base = select(Question.id).where(*conds, Question.category.in_(cats))
        if whole:
            ids = list(db.scalars(base.order_by(*order)))
        else:
            # dahulukan soal yang belum pernah dikerjakan siswa ini
            seen = exists().where(UserAnswer.user_id == user.id, UserAnswer.question_id == Question.id)
            chosen = list(db.scalars(base.order_by(seen, func.random()).limit(PER_SECTION)))
            ids = list(db.scalars(select(Question.id).where(Question.id.in_(chosen)).order_by(Question.exam_book_id, *order)))
        picked += [(i, key) for i in ids]
    return picked, title


def create(db: Session, user: User, body: JftCreate) -> ExamSession:
    picked, title = _pick(db, user, body)
    if len(picked) < MINIMUM:
        raise _err(422, "not_enough_questions", "Soal simulasi JFT yang sudah ditayangkan belum cukup.")
    credits = [c for given in db.scalars(select(ExamBook.credits).where(ExamBook.id.in_(
        select(Question.exam_book_id).where(Question.id.in_([i for i, _ in picked]))))) for c in given]
    used = {key for _, key in picked}
    limit = MINUTES * 60
    sections = [{"key": key, "title": name, "categories": [c.value for c in cats], "limit_s": limit, "used_s": 0.0,
                 "status": "pending"} for key, name, cats in SECTIONS if key in used]
    sections[0]["status"] = "active"
    s = ExamSession(
        user_id=user.id, kind=ExamKind.MOCK_FULL if len(used) == len(SECTIONS) else ExamKind.MOCK_LANGUAGE, mode=PracticeMode.MOCK,
        status=ExamStatus.IN_PROGRESS, total_questions=len(picked), time_limit_seconds=limit,
        config={"version": VERSION, "exam_type": PROGRAM, "title": title, "source": PROGRAM, "level": None,
                "book_id": str(body.book_id) if body.book_id else None, "audio_replay": "twice", "linear": ["listening"],
                "credits": list(dict.fromkeys(credits)),
                "missing_sections": [key for key, _, _ in SECTIONS if key not in used],
                "timer": {"shared_s": limit, "sections": sections, "current": 0, "last_tick": None}})
    db.add(s)
    db.flush()
    db.add_all(ExamSessionQuestion(session_id=s.id, question_id=qid, position=i, section=key) for i, (qid, key) in enumerate(picked, 1))
    db.flush()
    audit.record(db, "practice.started", user.id, "exam_session", str(s.id), meta={"mode": "mock", "n": len(picked), "exam": PROGRAM})
    return s


def estimate(db: Session, s: ExamSession, answers: dict[uuid.UUID, UserAnswer]) -> dict:
    cats = {b["category"]: b for b in _breakdown(db, s, answers)}
    out = []
    for key, name, members in SECTIONS:
        total = sum(cats.get(c.value, {}).get("total", 0) for c in members)
        correct = sum(cats.get(c.value, {}).get("correct", 0) for c in members)
        out.append({"key": key, "section": name, "total": total, "correct": correct, "tested": total > 0,
                    "percent": round(correct / total * 100) if total else None})
    total, correct = sum(x["total"] for x in out), sum(x["correct"] for x in out)
    return {"version": VERSION, "exam_type": PROGRAM, "sections": out, "total": total, "correct": correct,
            "percent": round(correct / total * 100) if total else 0, "disclaimer": NOTE}

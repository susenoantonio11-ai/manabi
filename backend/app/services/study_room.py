"""Ruang Belajar (自習室), persiapan ujian dengan bantuan (docs/127).

Bekerja di atas sesi latihan mode Learning yang sama. Catatan bantuan per soal disimpan di config sesi (`study`), jadi tidak ada
tabel baru: help = pernah memakai bantuan sebelum menjawab, state = hasil terakhir setelah soal itu diulang.
Petunjuk hanya disusun dari penjelasan yang sudah tersimpan di Question Bank dan tidak pernah menyebut jawabannya.
"""
import uuid
from typing import Literal, NotRequired, TypedDict

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import ExamSession, MediaAsset, Question, QuestionExplanation, UserAnswer
from app.models.enums import Category, ExplanationKind, PracticeMode
from app.models.learning import ExamSessionQuestion
from app.services import audio_script
from app.services.practice_service import _err

State = Literal["alone", "helped", "again"]
MAX_HINTS = 3


class Entry(TypedDict):
    """heard = berapa kali audionya selesai didengar sebelum menjawab, script = naskahnya dibuka lebih dulu (docs/129)."""
    help: NotRequired[bool]
    heard: NotRequired[int]
    script: NotRequired[bool]
    state: NotRequired[State]


class Hint(TypedDict):
    """look = tempat yang perlu diperhatikan (teksnya di halaman), point = poin kunci tersimpan, strike = satu pilihan salah dicoret."""
    kind: Literal["look", "point", "strike"]
    text: str | None
    option_id: uuid.UUID | None


def _open(db: Session, s: ExamSession, qid: uuid.UUID) -> Question:
    if s.mode != PracticeMode.LEARNING:
        raise _err(409, "not_study", "Bantuan hanya ada di Ruang Belajar.")
    if db.scalar(select(ExamSessionQuestion.id).where(ExamSessionQuestion.session_id == s.id,
                                                      ExamSessionQuestion.question_id == qid)) is None:
        raise _err(404, "not_in_session", "Soal tidak ada di sesi ini")
    return db.scalar(select(Question).where(Question.id == qid).options(selectinload(Question.options)))


def _answered(db: Session, s: ExamSession, qid: uuid.UUID) -> UserAnswer | None:
    return db.scalar(select(UserAnswer).where(UserAnswer.exam_session_id == s.id, UserAnswer.question_id == qid))


def _write(db: Session, s: ExamSession, qid: uuid.UUID, change: Entry) -> None:
    # Dua bantuan yang ditekan berdekatan tidak boleh saling menimpa
    db.refresh(s, with_for_update=True)
    study = dict((s.config or {}).get("study") or {})
    study[str(qid)] = {**study.get(str(qid), {}), **change}
    s.config = {**(s.config or {}), "study": study}
    db.flush()


def mark_help(db: Session, s: ExamSession, qid: uuid.UUID) -> None:
    """Bantuan dipakai. Sesudah soal dijawab, bantuan tidak mengubah catatannya lagi."""
    _open(db, s, qid)
    if _answered(db, s, qid) is None:
        _write(db, s, qid, {"help": True})


def mark_heard(db: Session, s: ExamSession, qid: uuid.UUID, times: int) -> None:
    """Dengaran ke berapa soal 聴解 dijawab, untuk analisis di halaman Persiapan."""
    if s.mode == PracticeMode.LEARNING:
        _write(db, s, qid, {"heard": times})


def build_hints(q: Question, notes: dict[int, str], points: list[str]) -> list[Hint]:
    """Paling banyak tiga, makin lama makin dekat. Catatan yang memuat jawabannya dilewati, dan selalu tersisa dua pilihan."""
    options = sorted(q.options, key=lambda o: o.position)
    key = next((o for o in options if o.is_correct), None)
    answer = key.text_ja.strip() if key else ""
    safe = [p for p in points if not answer or answer not in p]
    wrong = [o for o in options if not o.is_correct]
    note = {o.id: n for o in wrong if (n := notes.get(o.position)) and (not answer or answer not in n)}
    wrong.sort(key=lambda o: o.id not in note)  # yang punya alasan tertulis didahulukan
    out: list[Hint] = [{"kind": "look", "text": None, "option_id": None}]
    if safe:
        out.append({"kind": "point", "text": safe[0], "option_id": None})
    if key:
        for o in wrong[:max(0, len(options) - 2)]:
            out.append({"kind": "strike", "text": note.get(o.id), "option_id": o.id})
    return out[:MAX_HINTS]


def hints(db: Session, s: ExamSession, qid: uuid.UUID, step: int, lang: str = "id") -> tuple[list[Hint], int]:
    q = _open(db, s, qid)
    notes: dict[int, str] = {}
    points: list[str] = []
    for e in db.scalars(select(QuestionExplanation).where(
            QuestionExplanation.question_id == qid, QuestionExplanation.language == "id",
            QuestionExplanation.kind.in_([ExplanationKind.DISTRACTORS, ExplanationKind.EXAM_STRATEGY]))):
        if e.content.get("stale"):
            continue
        if e.kind == ExplanationKind.DISTRACTORS:
            notes = {n["position"]: n["note_id"] for n in e.content.get("options") or [] if n.get("note_id")}
        else:
            points = [x for x in e.content.get("key_points") or [] if x]
    found = build_hints(q, notes, points)
    if lang != "id":
        # Petunjuknya dipilih dari teks Indonesia, lalu ditulis dalam bahasa siswa bila sudah disiapkan (docs/208)
        from app.services import question_lang
        said = question_lang.said(db, q, lang)
        found = [{**h, "text": said.get(h["text"], h["text"])} if h["text"] else h for h in found]
    mark_help(db, s, qid)
    return found[:step], len(found)


def script(db: Session, s: ExamSession, qid: uuid.UUID) -> str | None:
    """Naskah audio 聴解 sebelum soal dijawab, hanya di Ruang Belajar dan dihitung sebagai bantuan. None = belum ada."""
    q = _open(db, s, qid)
    if q.category != Category.LISTENING:
        raise _err(422, "not_listening", "Soal ini tidak punya audio.")
    text = q.effective_passage_ja
    if not text and q.audio_asset_id and q.audio_start_ms is None:
        text = db.scalar(select(MediaAsset.transcript_ja).where(MediaAsset.id == q.audio_asset_id))
    if not text:
        why = db.scalar(select(QuestionExplanation.content["text"].astext).where(
            QuestionExplanation.question_id == qid, QuestionExplanation.language == "id", QuestionExplanation.kind == ExplanationKind.CORRECT_ANSWER))
        text = audio_script.split(why)[1]
    if _answered(db, s, qid) is None:
        _write(db, s, qid, {"help": True, "script": True})
    return text or None


def retry(db: Session, s: ExamSession, qid: uuid.UUID, option_id: uuid.UUID, helped: bool) -> bool:
    """Kerjakan lagi soal yang sudah dijawab. Naik satu tingkat setiap kali benar: diulang, dengan bantuan, bisa sendiri.

    Jawaban pertama tidak berubah, jadi nilai dan riwayat latihan tetap jujur."""
    q = _open(db, s, qid)
    first = _answered(db, s, qid)
    if first is None:
        raise _err(409, "not_answered", "Jawab soal ini dulu.")
    opt = next((o for o in q.options if o.id == option_id), None)
    if opt is None:
        raise _err(422, "bad_option", "Pilihan tidak valid")
    now = state_of(s, first)
    if not opt.is_correct:
        state: State = "again"
    elif now == "again" or helped:
        state = "alone" if now == "alone" else "helped"
    else:
        state = "alone"
    _write(db, s, qid, {"state": state})
    return opt.is_correct


def state_of(s: ExamSession, a: UserAnswer) -> State:
    """Hasil satu soal. Rumus yang sama dipakai halaman (`stateOf` di study-data.ts)."""
    return entry_state(((s.config or {}).get("study") or {}).get(str(a.question_id), {}), a.is_correct)


def entry_state(e: Entry, correct: bool) -> State:
    return e.get("state") or ("again" if not correct else "helped" if e.get("help") else "alone")

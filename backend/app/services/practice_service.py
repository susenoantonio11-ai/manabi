"""Practice Center dan Mock Examination: satu mesin sesi untuk semua mode.

- Mode dengan umpan balik langsung (learning, review, random, bookmark): kunci dan penjelasan tampil
  setelah soal dijawab, jawaban terkunci, SRS diperbarui saat menjawab.
- Mode ujian (exam, mock): jawaban boleh diganti sampai submit, kunci baru tampil setelah submit,
  waktu dijaga server.
- Hanya soal dengan kunci jawaban yang bisa dinilai. Kunci saran AI (belum diverifikasi) hanya ikut bila
  user memilihnya secara sadar, dan hasilnya diberi catatan.
"""
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import String, and_, case, cast, delete, exists, func, literal, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models import (
    MediaAsset, MediaFolder,
    Bookmark, ExamSession, ExamSessionQuestion, GrammarPattern, LearningProgress, Question, QuestionExplanation, QuestionOption, Tag,
    User, UserAnswer,
)
from app.models.content import question_grammar, question_tags
from app.models.enums import (
    AnswerOrigin, Category, ExamKind, ExamStatus, ExplanationKind, LearningItemType, PracticeMode, VerificationStatus,
)
from app.schemas.practice import (
    AvailabilityOut, ClassHistoryItem, ClassHistoryOut, ItemAnswer, PracticeCountOut, OptionPublic, PracticeCreate, SessionBrief, SessionFilters, SessionItem,
    SessionOut,
)
from app.services import audio_script, audit, srs
from app.services.question_service import visible_clause

INSTANT = {PracticeMode.LEARNING, PracticeMode.REVIEW, PracticeMode.RANDOM, PracticeMode.BOOKMARK}
GRACE_S = 20
SECTION = {Category.KANJI: "言語知識", Category.VOCABULARY: "言語知識", Category.GRAMMAR: "言語知識",
           Category.READING: "読解", Category.LISTENING: "聴解"}
CATEGORY_ORDER = [Category.KANJI, Category.VOCABULARY, Category.GRAMMAR, Category.READING]
MODE_TITLE = {"learning": "Latihan belajar", "exam": "Latihan mode ujian", "review": "Review soal lemah",
              "random": "Latihan acak", "bookmark": "Latihan bookmark"}
MIN_MOCK = 10


def reveal_of(s: ExamSession) -> str:
    """Kapan jawaban dibuka (menu Atur ujianmu, docs/130): each = setiap soal, part = setiap bagian, end = setelah selesai.
    Sesi tanpa aturan memakai kebiasaan modenya."""
    rules = (s.config or {}).get("rules")
    return rules["reveal"] if rules else "each" if s.mode in INSTANT else "end"


def _opened(s: ExamSession, items: list[ExamSessionQuestion]) -> set[uuid.UUID]:
    """Soal di bagian yang sudah ditutup, jawabannya sudah boleh terlihat."""
    if reveal_of(s) != "part":
        return set()
    cfg = s.config
    if "timer" in cfg:
        done = {x["key"] for x in cfg["timer"]["sections"] if x["status"] == "done"}
        return {i.question_id for i in items if i.section in done}
    out, at, opened = set(), 0, set(cfg["rules"]["opened"])
    ordered = sorted(items, key=lambda i: i.position)
    for part in cfg["rules"]["parts"]:
        if part["key"] in opened:
            out |= {i.question_id for i in ordered[at:at + part["n"]]}
        at += part["n"]
    return out


def open_part(db: Session, s: ExamSession, key: str) -> None:
    """Tutup satu bagian dan buka jawabannya. Jawaban di bagian itu tidak bisa diganti lagi."""
    db.refresh(s, with_for_update=True)
    rules = (s.config or {}).get("rules")
    if s.status != ExamStatus.IN_PROGRESS or not rules or rules["reveal"] != "part" or "timer" in s.config:
        raise _err(409, "not_by_part", "Jawaban sesi ini tidak dibuka per bagian.")
    if key not in {p["key"] for p in rules["parts"]}:
        raise _err(404, "no_part", "Bagian tidak ditemukan")
    if key not in rules["opened"]:
        s.config = {**s.config, "rules": {**rules, "opened": [*rules["opened"], key]}}
    db.flush()


def _err(status: int, code: str, message: str) -> HTTPException:
    return HTTPException(status, detail={"code": code, "message": message})


# ------------------------------------------------------------------ pemilihan soal

def _gradable(user: User, include_unverified: bool):
    origins = [AnswerOrigin.SOURCE_DOCUMENT, AnswerOrigin.USER_VERIFIED]
    if include_unverified:
        origins.append(AnswerOrigin.AI_SUGGESTED)
    return and_(
        visible_clause(user.id),
        # Soal 聴解 hanya bisa dikerjakan bila audionya sudah ditempel dari Media Library
        or_(Question.category != Category.LISTENING, Question.audio_asset_id.is_not(None)),
        Question.verification_status != VerificationStatus.REJECTED,
        Question.answer_origin.in_(origins),
        exists().where(QuestionOption.question_id == Question.id, QuestionOption.is_correct.is_(True)),
    )


def _last_wrong(user: User):
    last = (select(UserAnswer.is_correct).where(UserAnswer.user_id == user.id, UserAnswer.question_id == Question.id)
            .order_by(UserAnswer.answered_at.desc()).limit(1).scalar_subquery())
    return last.is_(False)


def _due(user: User, now: datetime):
    return exists().where(LearningProgress.user_id == user.id, LearningProgress.item_type == LearningItemType.QUESTION,
                          LearningProgress.item_id == Question.id, LearningProgress.due_at <= now)


def question_level():
    """Level JLPT satu soal, urutannya sama dengan Learning Materials: level yang dikonfirmasi pada materinya (file utama,
    lalu file paket), level koleksi Question Bank, folder soal, lalu folder dokumennya. NULL = belum diberi level."""
    from app.models import Document, LearningMaterial
    from app.models.learning_material import LearningMaterialAsset as Asset
    from app.models.question_bank import QuestionBankRecord, QuestionBankRecordQuestion

    def one(col, *where):
        return select(col).where(*where, col.is_not(None)).order_by(col).limit(1).correlate(Question).scalar_subquery()

    own = or_(LearningMaterial.document_id == Question.source_document_id,
              LearningMaterial.media_asset_id == Question.audio_asset_id)
    package = LearningMaterial.id.in_(select(Asset.material_id).where(
        or_(Asset.document_id == Question.source_document_id, Asset.media_asset_id == Question.audio_asset_id))
        .correlate(Question))
    return func.coalesce(
        one(LearningMaterial.jlpt_level, own),
        one(LearningMaterial.jlpt_level, package),
        one(QuestionBankRecord.jlpt_level, QuestionBankRecord.status == "saved",
            QuestionBankRecord.id == QuestionBankRecordQuestion.record_id,
            QuestionBankRecordQuestion.question_id == Question.id),
        one(MediaFolder.jlpt_level, MediaFolder.id == Question.folder_id),
        one(MediaFolder.jlpt_level, MediaFolder.id == Document.folder_id, Document.id == Question.source_document_id),
    )


def _filtered(user: User, f: SessionFilters):
    stmt = select(Question.id).where(_gradable(user, f.include_unverified_keys))
    if f.question_ids:
        stmt = stmt.where(Question.id.in_(f.question_ids))
    if f.categories:
        stmt = stmt.where(Question.category.in_(f.categories))
    if f.grammar_id:
        stmt = stmt.where(exists().where(question_grammar.c.question_id == Question.id,
                                         question_grammar.c.grammar_id == f.grammar_id))
    if f.difficulty:
        stmt = stmt.where(Question.difficulty.in_(f.difficulty))
    if f.level:
        stmt = stmt.where(question_level() == f.level)
    if f.source_document_id:
        stmt = stmt.where(Question.source_document_id == f.source_document_id)
    if f.tag:
        stmt = stmt.where(exists().where(question_tags.c.question_id == Question.id, question_tags.c.tag_id == Tag.id,
                                         Tag.owner_id == user.id, func.lower(Tag.name) == f.tag.strip().lower()))
    return stmt


def availability(db: Session, user: User, include_unverified: bool) -> AvailabilityOut:
    now = datetime.now(UTC)
    base = _gradable(user, include_unverified)
    by_cat = dict(db.execute(select(Question.category, func.count()).where(base).group_by(Question.category)).all())
    count = lambda *w: db.scalar(select(func.count()).select_from(Question).where(base, *w)) or 0  # noqa: E731
    leveled = select(question_level().label("lv")).where(base).subquery()
    by_level = dict(db.execute(select(leveled.c.lv, func.count()).where(leveled.c.lv.is_not(None)).group_by(leveled.c.lv)).all())
    unverified = db.scalar(select(func.count()).select_from(Question).where(
        _gradable(user, True), Question.answer_origin == AnswerOrigin.AI_SUGGESTED)) or 0
    listening_any = db.scalar(select(func.count()).select_from(Question).where(
        visible_clause(user.id), Question.category == Category.LISTENING, Question.audio_asset_id.is_not(None),
        Question.verification_status != VerificationStatus.REJECTED)) or 0
    from app.models.choukai import ChoukaiExam
    choukai_unpublished = db.scalar(select(func.count()).select_from(ChoukaiExam).where(
        ChoukaiExam.owner_id == user.id, ChoukaiExam.status != "published")) or 0
    return AvailabilityOut(
        listening_without_key=max(0, listening_any - by_cat.get(Category.LISTENING, 0)),
        choukai_unpublished=choukai_unpublished,
        total=sum(by_cat.values()), by_category={str(k): v for k, v in by_cat.items()},
        due=count(_due(user, now)), wrong=count(_last_wrong(user)),
        bookmarked=count(exists().where(Bookmark.question_id == Question.id, Bookmark.user_id == user.id)),
        unverified_keys=unverified,
        by_level={str(k): v for k, v in by_level.items()},
        unleveled=sum(by_cat.values()) - sum(by_level.values()),
    )


def wrong_count(db: Session, user: User) -> int:
    """Soal yang jawaban terakhirnya salah dan masih bisa dikerjakan."""
    return db.scalar(select(func.count()).select_from(Question).where(_gradable(user, False), _last_wrong(user))) or 0


def _mode_scope(stmt, user: User, mode: str, now: datetime):
    if mode == "review":
        return stmt.where(_due(user, now) | _last_wrong(user))
    if mode == "bookmark":
        return stmt.where(exists().where(Bookmark.question_id == Question.id, Bookmark.user_id == user.id))
    return stmt


def count_matching(db: Session, user: User, data: PracticeCreate) -> PracticeCountOut:
    """Jumlah soal yang benar-benar cocok dengan mode + semua filter (kategori, kesulitan, level, kunci AI)."""
    stmt = _mode_scope(_filtered(user, data.filters), user, data.mode, datetime.now(UTC))
    return PracticeCountOut(matching=db.scalar(select(func.count()).select_from(stmt.subquery())) or 0)


def _recommend_order(db: Session, user: User, now: datetime):
    """Urutan prioritas rekomendasi: terakhir salah > jatuh tempo SRS > belum pernah dikerjakan, ditambah bobot
    kategori dengan akurasi terendah dan sedikit acak supaya sesi berikutnya tidak identik."""
    acc = db.execute(select(Question.category, func.avg(case((UserAnswer.is_correct.is_(True), 1.0), else_=0.0)))
                     .join(Question, Question.id == UserAnswer.question_id)
                     .where(UserAnswer.user_id == user.id, UserAnswer.is_correct.is_not(None))
                     .group_by(Question.category)).all()
    weak = case(*[(Question.category == c, (1 - float(a)) * 2) for c, a in acc], else_=1.0) if acc else literal(1.0)
    never = ~exists().where(UserAnswer.user_id == user.id, UserAnswer.question_id == Question.id)
    score = (case((_last_wrong(user), 3.0), else_=0.0) + case((_due(user, now), 2.0), else_=0.0)
             + case((never, 1.5), else_=0.0) + weak + func.random() * 0.5)
    return score.desc()


def create_practice(db: Session, user: User, data: PracticeCreate) -> ExamSession:
    now = datetime.now(UTC)
    stmt = _mode_scope(_filtered(user, data.filters), user, data.mode, now)
    order = _recommend_order(db, user, now) if data.recommend else func.random()
    ids = list(db.scalars(stmt.order_by(order).limit(data.count)))
    if not ids:
        msg = {"review": "Belum ada soal yang perlu direview. Kerjakan latihan dulu.",
               "bookmark": "Belum ada soal bookmark dengan kunci jawaban."}.get(
            data.mode, "Tidak ada soal yang cocok dengan filter dan punya kunci jawaban.")
        raise _err(422, "no_questions", msg)
    mode = PracticeMode(data.mode)
    s = ExamSession(user_id=user.id, kind=ExamKind.PRACTICE, mode=mode, status=ExamStatus.IN_PROGRESS,
                    config={"filters": data.filters.model_dump(mode="json"), "requested": data.count,
                            "recommend": data.recommend,
                            "title": MODE_TITLE[data.mode] + (" (rekomendasi)" if data.recommend else "")},
                    time_limit_seconds=data.time_limit_minutes * 60 if data.time_limit_minutes else None,
                    total_questions=len(ids))
    return _store(db, user, s, ids)


def _store(db: Session, user: User, s: ExamSession, ids: list[uuid.UUID]) -> ExamSession:
    db.add(s)
    db.flush()
    cats = dict(db.execute(select(Question.id, Question.category).where(Question.id.in_(ids))).all())
    if s.mode == PracticeMode.MOCK:
        ids = sorted(ids, key=lambda i: CATEGORY_ORDER.index(cats[i]))
    for pos, qid in enumerate(ids, 1):
        db.add(ExamSessionQuestion(session_id=s.id, question_id=qid, position=pos, section=SECTION[cats[qid]]))
    db.flush()
    audit.record(db, "practice.started", user.id, "exam_session", str(s.id), meta={"mode": s.mode.value, "n": len(ids)})
    return s


# ------------------------------------------------------------------ sesi

def own(db: Session, user: User, sid: uuid.UUID) -> ExamSession:
    s = db.get(ExamSession, sid)
    if s is None or s.user_id != user.id:
        raise _err(404, "not_found", "Sesi latihan tidak ditemukan")
    return s


def _deadline(s: ExamSession) -> datetime | None:
    return s.started_at + timedelta(seconds=s.time_limit_seconds) if s.time_limit_seconds else None


def expire_if_needed(db: Session, user: User, s: ExamSession) -> bool:
    if "timer" in (s.config or {}):  # mock v2: timer per bagian, dijaga lewat tick
        return False
    dl = _deadline(s)
    if s.status == ExamStatus.IN_PROGRESS and dl and datetime.now(UTC) > dl + timedelta(seconds=GRACE_S):
        submit(db, user, s, expired=True)
        return True
    return False


def _answers(db: Session, s: ExamSession) -> dict[uuid.UUID, UserAnswer]:
    rows = db.scalars(select(UserAnswer).where(UserAnswer.exam_session_id == s.id).order_by(UserAnswer.answered_at))
    return {a.question_id: a for a in rows}


def answer(db: Session, user: User, s: ExamSession, qid: uuid.UUID, option_id: uuid.UUID | None,
           time_ms: int | None) -> None:
    from app.services import mock_exam_service as mock
    if mock.is_v2(s) and s.status == ExamStatus.IN_PROGRESS:
        mock.tick(db, user, s)
        if s.status != ExamStatus.IN_PROGRESS:
            db.commit()
            raise _err(409, "session_expired", "Waktu habis. Ujian sudah dikumpulkan otomatis.")
    if expire_if_needed(db, user, s):
        db.commit()
        raise _err(409, "session_expired", "Waktu habis. Sesi sudah dikumpulkan otomatis.")
    if s.status != ExamStatus.IN_PROGRESS:
        raise _err(409, "session_closed", "Sesi ini sudah selesai")
    item = db.scalar(select(ExamSessionQuestion).where(ExamSessionQuestion.session_id == s.id,
                                                       ExamSessionQuestion.question_id == qid))
    if item is None:
        raise _err(404, "not_in_session", "Soal tidak ada di sesi ini")
    if mock.is_v2(s) and item.section != mock.current_key(s):
        db.commit()
        raise _err(409, "section_locked", "Soal ini ada di bagian lain. Kerjakan bagian yang sedang berjalan.")
    q = db.scalar(select(Question).where(Question.id == qid).options(selectinload(Question.options)))
    opt = next((o for o in q.options if o.id == option_id), None) if option_id else None
    if option_id and opt is None:
        raise _err(422, "bad_option", "Pilihan tidak valid")
    existing = db.scalar(select(UserAnswer).where(UserAnswer.exam_session_id == s.id, UserAnswer.question_id == qid))
    if qid in _opened(s, list(db.scalars(select(ExamSessionQuestion).where(ExamSessionQuestion.session_id == s.id)))
                      if reveal_of(s) == "part" else []):
        raise _err(409, "part_opened", "Jawaban bagian ini sudah dibuka, jadi tidak bisa diganti lagi.")
    each = reveal_of(s) == "each"
    if each:
        if existing is not None:
            raise _err(409, "already_answered", "Soal ini sudah dijawab")
        if opt is None:
            raise _err(422, "bad_option", "Pilih salah satu jawaban")
        db.add(UserAnswer(user_id=user.id, question_id=qid, exam_session_id=s.id, selected_option_id=opt.id,
                          is_correct=opt.is_correct, time_spent_ms=time_ms, mode=s.mode))
        srs.record(db, user.id, qid, opt.is_correct, time_ms)
    else:
        if existing is not None:
            total_ms = (existing.time_spent_ms or 0) + (time_ms or 0)
            db.execute(delete(UserAnswer).where(UserAnswer.id == existing.id))
        else:
            total_ms = time_ms
        if opt is not None:
            db.add(UserAnswer(user_id=user.id, question_id=qid, exam_session_id=s.id, selected_option_id=opt.id,
                              is_correct=opt.is_correct, time_spent_ms=total_ms, mode=s.mode))
    db.flush()
    if each and s.mode in INSTANT and len(_answers(db, s)) >= s.total_questions:
        submit(db, user, s)


def mark(db: Session, s: ExamSession, qid: uuid.UUID, marked: bool) -> None:
    item = db.scalar(select(ExamSessionQuestion).where(ExamSessionQuestion.session_id == s.id,
                                                       ExamSessionQuestion.question_id == qid))
    if item is None:
        raise _err(404, "not_in_session", "Soal tidak ada di sesi ini")
    item.marked_for_review = marked


def _breakdown(db: Session, s: ExamSession, answers: dict[uuid.UUID, UserAnswer]) -> list[dict]:
    rows = db.execute(select(ExamSessionQuestion.question_id, ExamSessionQuestion.section, Question.category)
                      .join(Question, Question.id == ExamSessionQuestion.question_id)
                      .where(ExamSessionQuestion.session_id == s.id)).all()
    agg: dict[str, dict] = {}
    for qid, section, cat in rows:
        a = agg.setdefault(cat.value, {"category": cat.value, "section": section, "total": 0, "correct": 0, "answered": 0})
        a["total"] += 1
        if qid in answers:
            a["answered"] += 1
            a["correct"] += int(answers[qid].is_correct)
    order = [c.value for c in CATEGORY_ORDER]
    return sorted(agg.values(), key=lambda x: order.index(x["category"]) if x["category"] in order else 99)


def submit(db: Session, user: User, s: ExamSession, *, expired: bool = False) -> ExamSession:
    if s.status != ExamStatus.IN_PROGRESS:
        return s
    answers = _answers(db, s)
    now = datetime.now(UTC)
    if reveal_of(s) != "each":
        for a in answers.values():  # SRS untuk mode ujian dihitung saat dikumpulkan
            srs.record(db, user.id, a.question_id, a.is_correct, a.time_spent_ms, now)
    s.correct_count = sum(1 for a in answers.values() if a.is_correct)
    s.submitted_at = now
    s.status = ExamStatus.EXPIRED if expired else ExamStatus.SUBMITTED
    if s.mode == PracticeMode.MOCK:
        from app.services import mock_exam_service as mock
        s.estimated_result = mock.estimate(db, s, answers) if mock.is_v2(s) else _estimate(_breakdown(db, s, answers))
    audit.record(db, "practice.submitted", user.id, "exam_session", str(s.id),
                 meta={"correct": s.correct_count, "total": s.total_questions, "expired": expired})
    db.flush()
    return s


def _estimate(breakdown: list[dict]) -> dict:
    """Estimasi kasar skala 0-60 per bagian dari persentase benar.

    JLPT resmi memakai skor skala hasil equating, bukan persentase mentah, jadi angka ini hanya gambaran.
    Batas lulus resmi N1: total 100/180 dan minimal 19 di setiap bagian (jlpt.jp). Bagian 聴解 tidak diujikan
    di aplikasi ini, sehingga kelulusan tidak bisa ditentukan."""
    sections: dict[str, dict] = {}
    for b in breakdown:
        sec = sections.setdefault(b["section"], {"section": b["section"], "total": 0, "correct": 0})
        sec["total"] += b["total"]
        sec["correct"] += b["correct"]
    out = []
    for sec in sections.values():
        pct = sec["correct"] / sec["total"] if sec["total"] else 0
        out.append({**sec, "scaled_estimate": round(pct * 60), "meets_sectional_19": round(pct * 60) >= 19})
    return {"sections": out, "max_per_section": 60, "official_pass_total": 100, "official_sectional_min": 19,
            "listening_tested": False,
            "disclaimer": "Estimasi dari persentase benar, bukan skor resmi JLPT. Skor resmi memakai skala hasil "
                          "equating dan bagian 聴解 tidak diujikan di sini."}


def abandon(db: Session, s: ExamSession) -> None:
    if s.status == ExamStatus.IN_PROGRESS:
        s.status = ExamStatus.ABANDONED
        s.submitted_at = datetime.now(UTC)


# ------------------------------------------------------------------ output

def _title(s: ExamSession) -> str:
    return (s.config or {}).get("title") or ("Mock exam" if s.mode == PracticeMode.MOCK else "Latihan")


def brief(s: ExamSession, answered: int) -> SessionBrief:
    return SessionBrief(id=s.id, kind=s.kind.value, mode=s.mode.value, status=s.status.value, started_at=s.started_at,
                        submitted_at=s.submitted_at, time_limit_seconds=s.time_limit_seconds,
                        total_questions=s.total_questions, answered=answered,
                        correct_count=s.correct_count if s.status != ExamStatus.IN_PROGRESS or reveal_of(s) == "each" else None,
                        title=_title(s), estimated_result=s.estimated_result,
                        level=(s.config or {}).get("level"), source=(s.config or {}).get("source"))


def list_sessions(db: Session, user: User, limit: int = 30) -> list[SessionBrief]:
    sessions = list(db.scalars(select(ExamSession).where(ExamSession.user_id == user.id)
                               .order_by(ExamSession.started_at.desc()).limit(limit)))
    counts = dict(db.execute(select(UserAnswer.exam_session_id, func.count()).where(
        UserAnswer.exam_session_id.in_([s.id for s in sessions])).group_by(UserAnswer.exam_session_id)).all()) if sessions else {}
    out = []
    for s in sessions:
        if s.status == ExamStatus.IN_PROGRESS and s.mode in INSTANT:
            s.correct_count = None
        out.append(brief(s, counts.get(s.id, 0)))
    return out


def _recovered(db: Session, s: ExamSession, qids: list[uuid.UUID]) -> set[uuid.UUID]:
    """Soal yang dijawab benar sesudah sesi ini selesai. Ujian yang masih berjalan tidak dihitung supaya kuncinya tidak bocor."""
    if s.submitted_at is None:
        return set()
    return set(db.scalars(select(UserAnswer.question_id).join(ExamSession, ExamSession.id == UserAnswer.exam_session_id).where(
        UserAnswer.user_id == s.user_id, UserAnswer.question_id.in_(qids), UserAnswer.is_correct.is_(True),
        UserAnswer.answered_at > s.submitted_at, ExamSession.id != s.id,
        or_(ExamSession.status != ExamStatus.IN_PROGRESS,
            and_(ExamSession.mode.in_(INSTANT), func.coalesce(ExamSession.config["rules"]["reveal"].astext, "each") == "each")))))


def session_items(db: Session, items: list[ExamSessionQuestion], answers: dict[uuid.UUID, UserAnswer], *, closed: bool, instant: bool,
                  recovered: frozenset[uuid.UUID] | set[uuid.UUID] = frozenset(),
                  opened: frozenset[uuid.UUID] | set[uuid.UUID] = frozenset()) -> list[SessionItem]:
    """Isi soal untuk halaman. Kunci dan penjelasan hanya ikut bila sesinya selesai (closed) atau soalnya sudah dijawab di mode
    umpan balik langsung (instant), atau bagiannya sudah dibuka (opened). Dipakai juga oleh pembahasan di halaman Persiapan (exam_prep.py)."""
    qids = [i.question_id for i in items]
    qs = {q.id: q for q in db.scalars(select(Question).where(Question.id.in_(qids)).options(selectinload(Question.options)))}
    expl = db.scalars(select(QuestionExplanation).where(QuestionExplanation.question_id.in_(qids), QuestionExplanation.kind.in_(
        [ExplanationKind.FURIGANA, ExplanationKind.CORRECT_ANSWER, ExplanationKind.TRANSLATION_ID,
         ExplanationKind.DISTRACTORS, ExplanationKind.EXAM_STRATEGY])))
    furi: dict[uuid.UUID, dict] = {}
    texts: dict[tuple[uuid.UUID, ExplanationKind], str] = {}
    notes: dict[uuid.UUID, dict[int, str]] = {}
    points: dict[uuid.UUID, list[str]] = {}
    for e in expl:
        if e.kind in (ExplanationKind.DISTRACTORS, ExplanationKind.EXAM_STRATEGY):
            if e.language != "id" or e.content.get("stale"):
                continue  # ditulis untuk isi soal yang sudah berubah
            if e.kind == ExplanationKind.DISTRACTORS:
                notes[e.question_id] = {n["position"]: n["note_id"] for n in e.content.get("options") or [] if n.get("note_id")}
            else:
                points[e.question_id] = [x for x in e.content.get("key_points") or [] if x]
        elif e.kind == ExplanationKind.FURIGANA and e.language == "ja":
            furi[e.question_id] = e.content
        elif e.language == "id" and isinstance(e.content.get("text"), str):
            texts[(e.question_id, e.kind)] = e.content["text"]
    audio_ids = [q.audio_asset_id for q in qs.values() if q.audio_asset_id]
    transcripts = dict(db.execute(select(MediaAsset.id, MediaAsset.transcript_ja).where(MediaAsset.id.in_(audio_ids))).all()) if audio_ids else {}
    from app.services.learning_catalog_service import question_sources
    sources = question_sources(db, list(qs.values()))
    patterns: dict[uuid.UUID, tuple[uuid.UUID, str, dict[str, str]]] = {}
    for qid, gid, name, m_id, m_en in db.execute(select(
            question_grammar.c.question_id, GrammarPattern.id, GrammarPattern.pattern, GrammarPattern.meaning_id, GrammarPattern.meaning_en).join(
            GrammarPattern, GrammarPattern.id == question_grammar.c.grammar_id).where(
            question_grammar.c.question_id.in_(qids)).order_by(GrammarPattern.pattern)):
        patterns.setdefault(qid, (gid, name, {k: v for k, v in (("id", m_id), ("en", m_en)) if v}))
    out_items = []
    for it in items:
        q = qs[it.question_id]
        a = answers.get(q.id)
        revealed = closed or (instant and a is not None) or q.id in opened
        correct_opt = next((o.id for o in q.options if o.is_correct), None)
        note = {o.id: notes.get(q.id, {}).get(o.position) for o in q.options} if revealed else {}
        said, why = audio_script.heard(q.category == Category.LISTENING, q.effective_passage_ja, texts.get((q.id, ExplanationKind.CORRECT_ANSWER)))
        ans = None
        if a is not None or revealed:
            ans = ItemAnswer(selected_option_id=a.selected_option_id if a else None,
                             is_correct=(a.is_correct if a else False) if revealed else None,
                             correct_option_id=correct_opt if revealed else None,
                             time_spent_ms=a.time_spent_ms if a and closed else None)
        out_items.append(SessionItem(
            position=it.position, question_id=q.id, code=q.code, section=it.section, marked=it.marked_for_review,
            category=q.category, question_type=q.question_type, prompt_ja=q.prompt_ja,
            # Skrip audio 聴解 tidak dikirim sebelum jawaban dibuka (Exam Mode ditegakkan di server)
            passage_ja=said if (q.category != Category.LISTENING or revealed) else None,
            passage_id=q.passage_id if q.category == Category.READING else None,
            stem_ja=q.stem_ja, target_text=q.target_text,
            options=[OptionPublic(id=o.id, position=o.position, text_ja=o.text_ja) for o in sorted(q.options, key=lambda o: o.position)],
            furigana=furi.get(q.id), answer=ans, revealed=revealed,
            answer_origin=q.answer_origin if revealed else None,
            explanation=why if revealed else None,
            translation_id=texts.get((q.id, ExplanationKind.TRANSLATION_ID)) if revealed else None,
            audio_asset_id=q.audio_asset_id, image_asset_id=q.image_asset_id,
            audio_start_ms=q.audio_start_ms, audio_end_ms=q.audio_end_ms,
            # Klip dari audio panjang: skripnya sudah ada di passage_ja, bukan transkrip seluruh file
            transcript_ja=transcripts.get(q.audio_asset_id)
            if revealed and q.audio_asset_id and q.audio_start_ms is None else None,
            source_id=sources[q.id][0] if q.id in sources else None,
            source_title=sources[q.id][1] if q.id in sources else None,
            recovered=q.id in recovered and not (a is not None and a.is_correct),
            grammar_id=patterns[q.id][0] if revealed and q.id in patterns else None,
            grammar_ja=patterns[q.id][1] if revealed and q.id in patterns else None,
            grammar_meaning=patterns[q.id][2] if revealed and q.id in patterns else None,
            why_key=note.get(correct_opt),
            why_mine=note.get(a.selected_option_id) if a and a.selected_option_id != correct_opt else None,
            why_points=points.get(q.id, []) if revealed else [],
            why_options={k: v for k, v in note.items() if v},
        ))
    return out_items


def session_out(db: Session, user: User, s: ExamSession) -> SessionOut:
    items = list(db.scalars(select(ExamSessionQuestion).where(ExamSessionQuestion.session_id == s.id)
                            .order_by(ExamSessionQuestion.position)))
    answers = _answers(db, s)
    closed = s.status != ExamStatus.IN_PROGRESS
    instant = reveal_of(s) == "each"
    out_items = session_items(db, items, answers, closed=closed, instant=instant, opened=_opened(s, items),
                              recovered=_recovered(db, s, [i.question_id for i in items]) if closed else set())
    from app.services import mock_exam_service as mock
    timer = mock.timer_out(s)
    dl = _deadline(s)
    if timer is not None:
        remaining = timer.remaining_seconds
    else:
        remaining = max(0, int((dl - datetime.now(UTC)).total_seconds())) if dl and not closed else None
    b = brief(s, len(answers))
    if instant and not closed:
        b.correct_count = sum(1 for a in answers.values() if a.is_correct)
    return SessionOut(**b.model_dump(), instant_feedback=instant, remaining_seconds=remaining,
                      config=s.config or {}, items=out_items,
                      breakdown=_breakdown(db, s, answers) if closed else None, timer=timer, guard_log=s.guard_log,
                      analysis=(s.estimated_result or {}).get("ai") or (s.config or {}).get("analysis"))


HISTORY_LIMIT = 50
MAX_GAP_SECONDS = 300


def class_history(db: Session, user: User, category: Category, level: int | None) -> ClassHistoryOut:
    """Sesi latihan yang sudah dijawab dan semua soalnya dari satu kategori (dan level bila diminta), terbaru dulu.
    Mock exam dan sesi campuran tidak ikut supaya data antar kelas tidak tercampur."""
    cat = func.bool_and(Question.category == category)
    agg = (select(UserAnswer.exam_session_id.label("sid"),
                  func.bool_and(func.coalesce(question_level() == level, False)).label("at_level"))
           .join(Question, Question.id == UserAnswer.question_id)
           .where(UserAnswer.user_id == user.id, UserAnswer.exam_session_id.is_not(None))
           .group_by(UserAnswer.exam_session_id).having(cat).subquery())
    where = [ExamSession.user_id == user.id, ExamSession.mode != PracticeMode.MOCK, ExamSession.status != ExamStatus.ABANDONED]
    if level is not None:
        # Level sesi: dari filter saat sesi dibuat, dari pola grammar yang dilatih, atau dari soal yang dijawab
        filters = ExamSession.config["filters"]
        pattern = exists().where(cast(GrammarPattern.id, String) == filters["grammar_id"].astext,
                                 GrammarPattern.jlpt_level == level)
        where.append(or_(filters["level"].astext == str(level), pattern, agg.c.at_level))
    sessions = list(db.scalars(select(ExamSession).join(agg, agg.c.sid == ExamSession.id).where(*where)
                               .order_by(func.coalesce(ExamSession.submitted_at, ExamSession.started_at).desc())
                               .limit(HISTORY_LIMIT)))
    times: dict[uuid.UUID, list[datetime]] = {}
    if sessions:
        for sid, at in db.execute(select(UserAnswer.exam_session_id, UserAnswer.answered_at).where(
                UserAnswer.exam_session_id.in_([s.id for s in sessions])).order_by(UserAnswer.answered_at)):
            times.setdefault(sid, []).append(at)
    items = []
    for s in sessions:
        at = times.get(s.id, [])
        active = sum(min(max((b - a).total_seconds(), 0), MAX_GAP_SECONDS)
                     for a, b in zip([s.started_at, *at], at, strict=False))
        finished = s.status != ExamStatus.IN_PROGRESS
        score = round(s.correct_count / s.total_questions * 100) if finished and s.correct_count is not None and s.total_questions else None
        items.append(ClassHistoryItem(
            id=s.id, title=_title(s), status=s.status.value, last_at=max([s.submitted_at or s.started_at, *at]),
            answered=len(at), total=s.total_questions, minutes=max(1, round(active / 60)) if active else None, score_pct=score))
    items.sort(key=lambda x: x.last_at, reverse=True)
    scores = [i.score_pct for i in items if i.score_pct is not None]
    return ClassHistoryOut(items=items, average_pct=round(sum(scores) / len(scores)) if scores else None)

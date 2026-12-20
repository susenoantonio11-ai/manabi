"""JLPT Hub (/course/jlpt): lapisan navigasi, perencanaan, dan evaluasi di atas modul MANABI yang sudah ada.

Tidak ada tabel konten baru dan tidak ada salinan soal/materi. Angka diambil dari sumber aslinya:
- jumlah dan progres kosakata/kanji/grammar per level: overview Vocabulary Library, Kanji Library, Grammar Library;
- materi dan soal per level: katalog Learning Materials (Question Bank -> Learning Materials, hanya yang published);
- paket Choukai per level: katalog Choukai (published/ready);
- kompetensi, kesiapan, riwayat: jawaban dan sesi learner sendiri (exam_sessions, user_answers, choukai_attempts).
Bila datanya belum ada, nilai dikembalikan None/kosong supaya UI menampilkan state kosong yang jujur.
"""
import uuid
from datetime import date, datetime
from zoneinfo import ZoneInfo

from fastapi import HTTPException
from sqlalchemy import Integer, case, cast, func, select
from sqlalchemy.orm import Session

from app.models import ChoukaiAttempt, ChoukaiExam, ExamSession, Question, StudyPlan, UserAnswer
from app.models.enums import Category, ExamKind, ExamStatus
from app.models.jlpt import JlptExamSession
from app.models.student import StudentAccount
from app.models.user import User, UserSettings
from app.schemas.jlpt import (
    Competency, Countdown, ExamSessionIn, ExamSessionOut, HistoryItem, JlptOverview, LevelCard, ModuleStat, Readiness,
    Recommendation,
)
from app.services import audit, choukai_service, grammar_service, kanji_library_service, vocab_service
from app.services import learning_catalog_service as catalog_svc

MILESTONES = (1, 3, 7, 14, 30)
MIN_ANSWERS_READINESS = 30   # di bawah ini kesiapan tidak dihitung (terlalu sedikit bukti)
MIN_ANSWERS_WEAK = 5          # minimal jawaban per kompetensi sebelum dinilai lemah
COMPETENCIES = ("moji_goi", "grammar", "reading", "listening")
CAT_TO_COMP = {Category.KANJI: "moji_goi", Category.VOCABULARY: "moji_goi", Category.GRAMMAR: "grammar",
               Category.READING: "reading", Category.LISTENING: "listening"}


def _level_expr():
    """Level JLPT sebuah sesi: mock menyimpan config.level, Learning Center config.filters.level."""
    c = ExamSession.config
    return func.coalesce(cast(c["level"].astext, Integer), cast(c["filters"]["level"].astext, Integer),
                         cast(c["learning_filter"]["level"].astext, Integer))


def _today(user: User) -> tuple[str, date]:
    name = user.settings.timezone if user.settings else "Asia/Jakarta"
    try:
        tz = ZoneInfo(name)
    except Exception:  # zona tidak valid di data lama: pakai standar aplikasi
        name, tz = "Asia/Jakarta", ZoneInfo("Asia/Jakarta")
    return name, datetime.now(tz).date()


def _session_out(s: JlptExamSession) -> ExamSessionOut:
    return ExamSessionOut(id=s.id, exam_date=s.exam_date, label=s.label, levels=list(s.levels),
                          source_url=s.source_url, note=s.note)


def list_sessions(db: Session) -> list[ExamSessionOut]:
    return [_session_out(s) for s in db.scalars(select(JlptExamSession).order_by(JlptExamSession.exam_date))]


def create_session(db: Session, admin: User, body: ExamSessionIn) -> ExamSessionOut:
    s = JlptExamSession(exam_date=body.exam_date, label=body.label.strip(), levels=body.levels,
                        source_url=str(body.source_url), note=(body.note or "").strip() or None, created_by=admin.id)
    db.add(s)
    db.flush()
    audit.record(db, "jlpt.exam_session_created", admin.id, "jlpt_exam_sessions", str(s.id),
                 meta={"exam_date": body.exam_date.isoformat(), "levels": body.levels})
    return _session_out(s)


def delete_session(db: Session, admin: User, sid: uuid.UUID) -> None:
    s = db.get(JlptExamSession, sid)
    if s is None:
        raise HTTPException(404, detail={"code": "not_found", "message": "Jadwal ujian tidak ditemukan"})
    audit.record(db, "jlpt.exam_session_deleted", admin.id, "jlpt_exam_sessions", str(s.id),
                 meta={"exam_date": s.exam_date.isoformat()})
    db.delete(s)


def _target(db: Session, user: User) -> tuple[int | None, str | None]:
    st = user.settings
    if st and st.target_jlpt_level:
        return st.target_jlpt_level, "settings"
    acc = db.scalar(select(StudentAccount).where(StudentAccount.user_id == user.id))
    if acc and acc.target_level and acc.target_level[1:].isdigit():
        return int(acc.target_level[1:]), "student"
    return None, None


def countdown(user_date: date | None, target_level: int | None, sessions: list[ExamSessionOut], today: date) -> Countdown:
    """Hitungan hari berbasis tanggal saja (zona waktu learner), jadi tidak ada selisih satu hari karena jam."""
    upcoming = [s for s in sessions if s.exam_date >= today and (target_level is None or target_level in s.levels)]
    nxt = upcoming[0] if upcoming else None

    def build(d: date, label: str | None, source: str, url: str | None) -> Countdown:
        days = (d - today).days
        milestone = next((m for m in MILESTONES if 1 <= days <= m), None)
        return Countdown(status="today" if days == 0 else "upcoming", exam_date=d, days_left=days, label=label,
                         source=source, source_url=url, milestone=milestone,
                         next_session=next((s for s in upcoming if s.exam_date > d), None))

    if user_date is not None:
        if user_date >= today:
            same = next((s for s in sessions if s.exam_date == user_date), None)
            return build(user_date, same.label if same else None, "user", same.source_url if same else None)
        return Countdown(status="past", exam_date=user_date, days_left=(user_date - today).days, source="user",
                         next_session=nxt)
    if nxt is not None:
        return build(nxt.exam_date, nxt.label, "session", nxt.source_url)
    return Countdown(status="unconfirmed")


def _history(db: Session, user: User, limit: int = 8) -> list[HistoryItem]:
    lv = _level_expr().label("lv")
    rows = db.execute(select(ExamSession, lv).where(
        ExamSession.user_id == user.id, ExamSession.status != ExamStatus.ABANDONED)
        .order_by(ExamSession.started_at.desc()).limit(limit)).all()
    ids = [s.id for s, _ in rows]
    answered = dict(db.execute(select(UserAnswer.exam_session_id, func.count(func.distinct(UserAnswer.question_id)))
                               .where(UserAnswer.exam_session_id.in_(ids)).group_by(UserAnswer.exam_session_id)).all()) if ids else {}
    out: list[HistoryItem] = []
    for s, level in rows:
        mock = s.kind != ExamKind.PRACTICE and s.kind != ExamKind.CUSTOM
        done = s.status != ExamStatus.IN_PROGRESS
        score = round(s.correct_count * 100 / s.total_questions, 1) if done and s.correct_count is not None and s.total_questions else None
        dur = int((s.submitted_at - s.started_at).total_seconds()) if s.submitted_at else None
        out.append(HistoryItem(
            id=s.id, kind="mock" if mock else "practice", title=(s.config or {}).get("title") or "Practice",
            level=level, status=s.status.value if hasattr(s.status, "value") else str(s.status), started_at=s.started_at,
            submitted_at=s.submitted_at, total=s.total_questions, answered=answered.get(s.id, 0),
            correct=s.correct_count if done else None, score_pct=score, duration_s=dur,
            href=f"/practice/session/{s.id}"))
    for a, e in db.execute(select(ChoukaiAttempt, ChoukaiExam).join(ChoukaiExam, ChoukaiExam.id == ChoukaiAttempt.exam_id)
                           .where(ChoukaiAttempt.user_id == user.id, ChoukaiAttempt.status != "abandoned")
                           .order_by(ChoukaiAttempt.started_at.desc()).limit(limit)).all():
        dur = int((a.submitted_at - a.started_at).total_seconds()) if a.submitted_at else None
        score = round(a.accuracy * 100, 1) if a.accuracy is not None else None  # accuracy disimpan 0..1
        out.append(HistoryItem(
            id=a.id, kind="choukai", title=e.title, level=e.jlpt_level, status=a.status, started_at=a.started_at,
            submitted_at=a.submitted_at, total=a.total_questions, answered=a.answered, correct=a.correct,
            score_pct=score if a.status != "in_progress" else None, duration_s=dur,
            href=f"/practice/choukai/{e.id}/{'exam' if a.mode == 'exam' else 'learn'}"))
    out.sort(key=lambda h: h.started_at, reverse=True)
    return out[:limit]


def _competency(db: Session, user: User, level: int) -> list[Competency]:
    lv = _level_expr()
    rows = db.execute(
        select(Question.category, func.count(), func.sum(case((UserAnswer.is_correct, 1), else_=0)))
        .select_from(UserAnswer)
        .join(ExamSession, ExamSession.id == UserAnswer.exam_session_id)
        .join(Question, Question.id == UserAnswer.question_id)
        .where(UserAnswer.user_id == user.id, lv == level)
        .group_by(Question.category)).all()
    agg = {k: [0, 0] for k in COMPETENCIES}
    for cat, n, ok in rows:
        key = CAT_TO_COMP.get(Category(cat) if not isinstance(cat, Category) else cat)
        if key:
            agg[key][0] += int(n or 0)
            agg[key][1] += int(ok or 0)
    # Choukai Studio (Learning/Exam Mode) menyimpan jawabannya sendiri: ikut dihitung ke Choukai pada level paketnya
    ch = db.execute(select(func.coalesce(func.sum(ChoukaiAttempt.with_key), 0), func.coalesce(func.sum(ChoukaiAttempt.correct), 0))
                    .join(ChoukaiExam, ChoukaiExam.id == ChoukaiAttempt.exam_id)
                    .where(ChoukaiAttempt.user_id == user.id, ChoukaiAttempt.status == "submitted",
                           ChoukaiExam.jlpt_level == level, ChoukaiAttempt.correct.is_not(None))).one()
    agg["listening"][0] += int(ch[0] or 0)
    agg["listening"][1] += int(ch[1] or 0)
    return [Competency(key=k, answered=n, correct=ok, accuracy_pct=round(ok * 100 / n, 1) if n else None)
            for k, (n, ok) in agg.items()]


def overview(db: Session, user: User, level: int | None) -> JlptOverview:
    if user.settings is None:
        user.settings = UserSettings()
        db.flush()
    tzname, today = _today(user)
    target, target_src = _target(db, user)
    level = level or target or 5
    sessions = list_sessions(db)

    vocab = {s.level: s for s in vocab_service.overview(db, user).levels}
    kanji = {s.level: s for s in kanji_library_service.overview(db, user).levels}
    grammar = {s.level: s for s in grammar_service.facets(db, user).levels}
    cat = catalog_svc.catalog(db, user, level)
    mats = {c.level: c for c in cat.levels}
    choukai = choukai_service.catalog(db, user).levels

    cards: list[LevelCard] = []
    for lv in (5, 4, 3, 2, 1):
        v, k, g, m = vocab.get(lv), kanji.get(lv), grammar.get(lv), mats.get(lv)
        vt, vm = (v.database_total, v.mastered) if v else (0, 0)
        kt, km = (k.total, k.mastered) if k else (0, 0)
        gt, gm = (g.total, g.mastered) if g else (0, 0)
        total = vt + kt + gt
        cards.append(LevelCard(level=lv, materials=m.materials if m else 0, questions=m.questions if m else 0,
                               vocab_total=vt, vocab_mastered=vm, kanji_total=kt, kanji_mastered=km,
                               grammar_total=gt, grammar_mastered=gm, choukai_materials=int(choukai.get(str(lv), 0)),
                               progress_pct=round((vm + km + gm) * 100 / total, 1) if total else None))
    cur = next(c for c in cards if c.level == level)
    lvx = _level_expr()
    mocks_done = db.scalar(select(func.count()).select_from(ExamSession).where(
        ExamSession.user_id == user.id, ExamSession.kind != ExamKind.PRACTICE, ExamSession.kind != ExamKind.CUSTOM,
        ExamSession.status.in_([ExamStatus.SUBMITTED, ExamStatus.EXPIRED]), lvx == level)) or 0
    reading_q = int(cat.categories.get("reading", 0))
    modules = [
        ModuleStat(key="vocabulary", total=cur.vocab_total, done=cur.vocab_mastered),
        ModuleStat(key="kanji", total=cur.kanji_total, done=cur.kanji_mastered),
        ModuleStat(key="grammar", total=cur.grammar_total, done=cur.grammar_mastered),
        ModuleStat(key="reading", total=reading_q),
        ModuleStat(key="choukai", total=cur.choukai_materials),
        ModuleStat(key="mock", total=cur.questions, done=mocks_done),
    ]

    comp = _competency(db, user, level)
    answered = sum(c.answered for c in comp)
    correct = sum(c.correct for c in comp)
    readiness = Readiness(pct=round(correct * 100 / answered, 1) if answered >= MIN_ANSWERS_READINESS else None,
                          answered=answered, min_answers=MIN_ANSWERS_READINESS,
                          status="ok" if answered >= MIN_ANSWERS_READINESS else "insufficient_data")

    content = {"moji_goi": cur.vocab_total + cur.kanji_total, "grammar": cur.grammar_total, "reading": reading_q,
               "listening": cur.choukai_materials + int(cat.categories.get("listening", 0))}
    rated = [c for c in comp if c.answered >= MIN_ANSWERS_WEAK and c.accuracy_pct is not None]
    weakest = [c.key for c in sorted(rated, key=lambda c: c.accuracy_pct)[:2] if c.accuracy_pct < 80]
    untouched = [c.key for c in comp if c.answered == 0 and content.get(c.key)]
    if weakest or untouched:
        rec_status = "ok"
    elif not any(content.values()):
        rec_status = "no_content"
    else:
        rec_status = "on_track" if rated else "insufficient_data"

    history = _history(db, user)
    has_plan = bool(db.scalar(select(func.count()).select_from(StudyPlan).where(
        StudyPlan.user_id == user.id, StudyPlan.is_active.is_(True))))
    return JlptOverview(
        level=level, target_level=target, target_source=target_src, target_exam_date=user.settings.target_exam_date,
        timezone=tzname, today=today,
        countdown=countdown(user.settings.target_exam_date, target, sessions, today),
        levels=cards, modules=modules, competency=comp, readiness=readiness,
        last_activity=history[0] if history else None, history=history[:5],
        recommendation=Recommendation(status=rec_status, weakest=weakest, untouched=untouched),
        sessions=[s for s in sessions if s.exam_date >= today], has_plan=has_plan)

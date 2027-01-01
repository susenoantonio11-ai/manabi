"""Ruang kendali akun official (docs/172): hitungan setiap jalur kerja, keadaan sakelar, mesin, dan daftar siswa.

Semua angka dibaca dari hitungan yang sudah dipakai halaman kerjanya masing-masing, supaya tidak ada dua angka yang berbeda.
"""
import logging
from collections import Counter, defaultdict
from datetime import UTC, datetime, timedelta
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

import httpx
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.ai.metering import USAGE_ACTION
from app.core.config import get_settings
from app.models import (
    AuditLog, Certificate, Enrollment, ExplainerVideo, ExtractionJob, LessonExplainer, Question, QuizDraft, SiteSetting, StudentAccount,
    TranscriptionJob, User, UserSettings,
)
from app.models.enums import EnrollmentStatus, JobStatus, TranscriptionStatus, UserRole
from app.models.question_report import QuestionReport
from app.schemas.control_room import AiUse, Board, Item, Line, Machine, Station, StudentProgram, StudentRow, Switches
from app.services import captcha, clone_voice, content_studio_service, curriculum_book, explanation_drafts, login_guard, mailer, meaning_checks, my_learning, pattern_tips, speech, subtitle_fill, tip_fill
from app.services.quiz_service import student_ready
from app.worker.jobs import RUNNING

log = logging.getLogger("app.control_room")
SHOWN = 4                       # baris di panel, sisanya di halaman kerjanya
QUIET = timedelta(days=7)
DESK = "/course/add-material"
EXTRACTING = (JobStatus.EXTRACTING, JobStatus.DETECTING, JobStatus.STRUCTURING, JobStatus.ENRICHING)


def _desk(section: str, **more: str) -> str:
    return f"{DESK}?{urlencode({'section': section, **more})}"


# ------------------------------------------------------------------ jalur

def _materials(db: Session, admin: User) -> Line:
    items = content_studio_service.list_items(db, admin).items

    def station(key: str, waiting: bool, *stages: str) -> Station:
        rows = [x for x in items if x.stage in stages]
        return Station(key=key, waiting=waiting, count=len(rows), items=[
            Item(title=x.title, kind=x.category, level=x.jlpt_level, count=x.question_count or None, at=x.updated_at, href=f"{DESK}?item={x.id}",
                 state={"failed": "failed", "ready_to_publish": "ready"}.get(x.stage)) for x in rows[:SHOWN]])

    return Line(key="materials", stations=[
        station("todo", True, "uploaded", "failed"), station("reading", False, "processing"),
        station("review", True, "needs_review", "ready_to_publish"), station("live", False, "published")])


def _questions(db: Session) -> Line:
    writing, review = [], []
    for d in db.scalars(select(QuizDraft).where(QuizDraft.status.in_(("writing", "draft", "failed", "published"))).order_by(QuizDraft.updated_at.desc())):
        left = [x for x in d.items if not x.get("question_id")]
        row = Item(title=d.title, kind=d.category, level=d.jlpt_level, at=d.updated_at, href=_desk("quiz", quiz=str(d.id)))
        if d.status == "writing":
            writing.append(row.model_copy(update={"count": d.wanted}))
        elif left:
            review.append(row.model_copy(update={"count": len(left), "total": sum(bool(x["checked"]) for x in left), "state": "checked"}))
        elif d.status == "failed":
            review.append(row.model_copy(update={"count": 0, "state": "failed"}))
    live = db.execute(select(Question.category, func.count()).where(student_ready()).group_by(Question.category).order_by(func.count().desc())).all()
    reports = select(QuestionReport).where(QuestionReport.resolved_at.is_(None))
    told = db.execute(reports.join(Question, Question.id == QuestionReport.question_id).add_columns(Question.stem_ja, Question.category)
                      .order_by(QuestionReport.created_at.desc()).limit(SHOWN)).all()

    def of(key: str, waiting: bool, rows: list[Item]) -> Station:
        # Kuis yang gagal ditulis tetap satu hal yang menunggu, walau belum ada soalnya
        return Station(key=key, waiting=waiting, count=sum(max(x.count or 0, 1) for x in rows), items=rows[:SHOWN])

    return Line(key="questions", stations=[
        of("writing", False, writing), of("review", True, review),
        Station(key="live", waiting=False, count=sum(n for _, n in live), items=[Item(kind=c.value, count=n, href=_desk("all") + "#stok") for c, n in live]),
        Station(key="reported", waiting=True, count=db.scalar(select(func.count()).select_from(reports.subquery())) or 0, items=[
            Item(title=(stem or "")[:80] or None, kind=cat.value, state=r.reason, note=r.note, at=r.created_at, href=f"/resources/question-bank/questions/{r.question_id}")
            for r, stem, cat in told])])


def _videos(db: Session) -> Line:
    """Video Sensei dan papan bersuara. Yang gagal ikut menunggu, karena hanya akun official yang bisa mengulangnya."""
    place = {"draft": "script", "processing": "making", "generating": "making", "review": "review", "failed": "review", "approved": "live"}
    rows: dict[str, list[tuple[datetime, Item]]] = defaultdict(list)
    counts: Counter[str] = Counter()
    for m, state in ((ExplainerVideo, None), (LessonExplainer, "board")):
        for status, n in db.execute(select(m.status, func.count()).group_by(m.status)):
            counts[place.get(status, "")] += n
        for status, key in place.items():
            for title, target, kind, at in db.execute(select(m.title, m.target_key, m.source["kind"].astext, m.updated_at).where(m.status == status)
                                                      .order_by(m.updated_at.desc()).limit(SHOWN)):
                rows[key].append((at, Item(title=title, kind=kind, at=at, state="failed" if status == "failed" else state,
                                           href=_desk("explainer", explain=target, **({"type": kind} if kind else {})))))
    return Line(key="videos", stations=[
        Station(key=k, waiting=k == "review", count=counts[k], items=[i for _, i in sorted(rows[k], key=lambda r: r[0], reverse=True)[:SHOWN]])
        for k in ("script", "making", "review", "live")])


def _explanations(db: Session) -> Line:
    why, tips = explanation_drafts.overview(db), pattern_tips.overview(db)
    links = {"why": _desk("all", why="1"), "tip": _desk("all", tips="1"), "meaning": _desk("all", meaning="1")}
    lack: Counter[str] = Counter()
    for c in why.cells:
        lack[c.category.value] += c.open
    tip_lack = sum(c.open for c in tips.cells)

    def split(key: str, waiting: bool, **counts: int) -> Station:
        return Station(key=key, waiting=waiting, count=sum(counts.values()), items=[Item(kind=k, count=n, href=links[k]) for k, n in counts.items() if n])

    return Line(key="explanations", stations=[
        Station(key="missing", waiting=False, count=sum(lack.values()) + tip_lack, items=[
            *([Item(kind="tip", count=tip_lack, href=links["tip"])] if tip_lack else []),
            *(Item(kind=k, count=n, href=links["why"]) for k, n in lack.most_common() if n)]),
        split("writing", False, why=why.working, tip=tips.working),
        split("approve", True, why=why.ready, tip=tips.ready, meaning=meaning_checks.waiting(db)),
        split("live", False, why=sum(c.total - c.missing for c in why.cells), tip=sum(c.live for c in tips.cells))])


def _learners():
    return select(User.id).where(User.role == UserRole.LEARNER, User.is_active.is_(True), User.is_demo.is_(False))


def _active():
    """Program yang masih berlaku. Yang masanya lewat tidak dihitung walau statusnya belum diperbarui."""
    return Enrollment.status == EnrollmentStatus.ACTIVE, or_(Enrollment.expires_at.is_(None), Enrollment.expires_at > datetime.now(UTC))


def _students(db: Session) -> Line:
    rows = students(db)
    today = datetime.now(UTC)
    new = sorted(rows, key=lambda r: r.joined_at, reverse=True)
    none, learning = [r for r in new if not r.programs], [r for r in rows if r.programs]
    passed = db.execute(select(Certificate, Enrollment.program, User.display_name).join(Enrollment, Enrollment.id == Certificate.enrollment_id)
                        .join(User, User.id == Certificate.user_id).where(User.id.in_(_learners())).order_by(Certificate.created_at.desc())).all()

    def person(r: StudentRow) -> Item:
        # Akun tanpa ID Siswa belum punya absensi, jadi halaman membukanya di daftar siswa
        return Item(title=r.name, state="joined", at=r.joined_at, href=f"/my-learning?{urlencode({'siswa': r.student_id})}#absensi" if r.student_id else None)

    return Line(key="students", stations=[
        Station(key="accounts", waiting=False, count=len(rows), items=[person(r) for r in new[:SHOWN]]),
        Station(key="noprogram", waiting=True, count=len(none), items=[person(r) for r in none[:SHOWN]]),
        Station(key="learning", waiting=False, count=len(learning), items=[
            Item(state="day", count=sum(r.last_at is not None and today - r.last_at < timedelta(days=1) for r in learning)),
            Item(state="idle", count=sum(r.idle for r in learning))]),
        Station(key="passed", waiting=False, count=len({c.user_id for c, _, _ in passed}), items=[
            Item(title=name, kind=program, at=c.created_at, href=f"/sertifikat/{c.code}") for c, program, name in passed[:SHOWN]])])


def board(db: Session, admin: User) -> Board:
    return Board(at=datetime.now(UTC), lines=[_materials(db, admin), _questions(db), _videos(db), _explanations(db), _students(db)])


# ------------------------------------------------------------------ siswa

def students(db: Session) -> list[StudentRow]:
    now = datetime.now(UTC)
    people = db.execute(select(User.id, User.display_name, User.created_at, StudentAccount.full_name, StudentAccount.student_id, UserSettings.timezone)
                        .outerjoin(StudentAccount, StudentAccount.user_id == User.id).outerjoin(UserSettings, UserSettings.user_id == User.id)
                        .where(User.id.in_(_learners()))).all()
    programs: dict = defaultdict(list)
    since: dict = {}
    for e in db.scalars(select(Enrollment).where(*_active()).order_by(Enrollment.created_at)):
        programs[e.user_id].append(StudentProgram(program=e.program, level=e.level))
        since[e.user_id] = e.activated_at or e.created_at      # program terakhir yang diambil
    seen = my_learning.month_of_all(db, {p.id: ZoneInfo(p.timezone or "Asia/Jakarta") for p in people})
    rows = []
    for p in people:
        last, days = seen[p.id]
        rows.append(StudentRow(id=p.id, name=p.full_name or p.display_name, student_id=p.student_id, joined_at=p.created_at, programs=programs[p.id],
                               last_at=last, days=days, idle=bool(programs[p.id]) and now - max(last or since[p.id], since[p.id]) >= QUIET))
    return sorted(rows, key=lambda r: (r.last_at or datetime.min.replace(tzinfo=UTC), r.joined_at), reverse=True)


# ------------------------------------------------------------------ sakelar dan mesin

def switches(db: Session, background: str, levels: list[str]) -> Switches:
    saved = {k: v for k, v in db.execute(select(SiteSetting.key, SiteSetting.value).where(
        SiteSetting.key.in_((subtitle_fill.SETTING, tip_fill.SETTING, clone_voice.SETTING))))}
    return Switches(background=background, levels=levels, public_book=curriculum_book.access(db) == "public",
                    download=curriculum_book.download_access(db) == "students", subtitles=saved.get(subtitle_fill.SETTING) == "on",
                    tips=saved.get(tip_fill.SETTING, "on") == "on", voice=saved.get(clone_voice.SETTING))


def _worker() -> str:
    s = get_settings()
    if not s.remote_worker_enabled:
        return "off"
    try:
        return "on" if httpx.get(f"{s.ai_worker_url.rstrip('/')}/health", timeout=4).is_success else "lost"
    except httpx.HTTPError as e:
        log.warning("AI Worker tidak menjawab: %s", type(e).__name__)
        return "lost"


def machine(db: Session) -> Machine:
    purpose, ok = AuditLog.meta["purpose"].astext, AuditLog.meta["ok"].astext == "true"
    uses = db.execute(select(purpose, func.count(), func.count().filter(~ok)).where(
        AuditLog.action == USAGE_ACTION, AuditLog.created_at >= datetime.now(UTC) - QUIET).group_by(purpose).order_by(func.count().desc())).all()

    def n(model, *where) -> int:
        return db.scalar(select(func.count()).select_from(model).where(*where)) or 0

    V, busy = ExplainerVideo, or_(ExplainerVideo.status == "processing", ExplainerVideo.redo_at.is_not(None))
    working = n(TranscriptionJob, TranscriptionJob.status.in_(RUNNING)) + n(ExtractionJob, ExtractionJob.status.in_(EXTRACTING)) + n(V, busy, V.progress.between(1, 99))
    queued = n(TranscriptionJob, TranscriptionJob.status == TranscriptionStatus.QUEUED) + n(ExtractionJob, ExtractionJob.status == JobStatus.QUEUED) + n(V, busy, ~V.progress.between(1, 99))
    mail, robot = mailer.status(db)["configured"], captcha.keys(db) is not None
    fails, places = login_guard.failed_today(db)
    db.commit()     # pemeriksaan di bawah menunggu jaringan, koneksi database jangan ditahan
    return Machine(calls=sum(c for _, c, _ in uses), errors=sum(e for _, _, e in uses), uses=[AiUse(purpose=p or "-", calls=c) for p, c, _ in uses],
                   worker=_worker(), working=working, queued=queued, voices=speech.languages(), mail=mail, captcha=robot, login_fails=fails, login_places=places)

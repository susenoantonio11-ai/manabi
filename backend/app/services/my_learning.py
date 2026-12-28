"""My Learning (docs/136): satu rapor dan satu sertifikat untuk semua program.

Program, level, dan tanggal mulai dibaca dari enrollment siswa, jadi program baru tidak perlu rapor sendiri. Semua nilai dihitung dari
jawaban, sesi, catatan kelas, dan Study Planner yang sudah tersimpan. Yang belum ada dikirim kosong, tidak pernah ditebak.

Istilahnya:
- hadir = hari yang punya kegiatan belajar (jawaban, kartu, catatan pelajaran, Choukai) atau minimal 5 menit di halaman belajar, menurut
  zona waktu siswa. Jam mulai dan selesainya dari kegiatan yang sama, jadi absensi, rapor, dan sertifikat tidak pernah berbeda
- tugas = tugas Study Planner yang tanggalnya sudah lewat, atau yang hari ini sudah selesai
- kuis dan latihan = sesi soal yang sudah selesai, selain simulasi
- pertemuan = pelajaran Smart Classroom yang catatannya sudah ditandai selesai
- nilai satu pelajaran di sertifikat = jawaban terakhir setiap soal sejak program dimulai
Jawaban di ujian yang masih berjalan tidak ikut, supaya hasilnya tidak bocor lewat rapor.
"""
import io
import secrets
import uuid
from collections import Counter as Tally
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

import segno
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import (
    Bookmark, CardReview, Certificate, ChoukaiAttempt, ClassNote, ClassStart, Enrollment, ExamSession, GrammarUserState,
    LearningProgress, Question, QuestionOption, ReportShare, StudentAccount, StudyCard, StudyPlan, StudyPlanItem, StudyPresence, User, UserAnswer,
)
from app.models.enums import Category, EnrollmentStatus, ExamStatus, PracticeMode, StudyCardKind, UserRole
from app.models.learning import ExamSessionQuestion
from app.schemas import my_learning as out
from app.services import audit, card_review_log, enrollment, exam_prep, exam_program, grammar_service, kanji_library_service, planner_service, student_portal, vocab_service
from app.services.choukai_service import catalog as choukai_catalog
from app.services.practice_service import _err, question_level, reveal_of
from app.services.streak import compute_streak
from app.services.study_room import entry_state

K, V, G, R, L = Category.KANJI, Category.VOCABULARY, Category.GRAMMAR, Category.READING, Category.LISTENING
CATS = [K, V, G, R, L]
SUBJECTS: dict[str, list[Category]] = {"jlpt": CATS, "jft": CATS, "kanji": [K], "daily": [L], "business": [L]}
# Kelas Smart Classroom -> pelajaran di rapor. Kelas huruf dasar (intro) dihitung pertemuannya, tetapi tidak punya nilai sendiri.
COURSES = {"kanji": K, "vocabulary": V, "grammar": G, "reading": R, "dokkai": R, "choukai": L}


def subjects_of(program: str) -> list[Category]:
    """Program satu pelajaran (kelas master) dinilai dari pelajarannya, program baru lainnya dari kelima pelajaran."""
    return SUBJECTS.get(program) or ([COURSES[program]] if program in COURSES else CATS)
# Kata kunci kategori Choukai praktis, sama dengan CHOUKAI_CATEGORIES di frontend/src/lib/choukai-categories.ts
WORKPLACE = ("workplace japanese", "職場の日本語", "bahasa jepang tempat kerja")
PRACTICAL = ("daily conversation", "日常会話", "percakapan sehari-hari", "situational listening", "場面別", "video listening", "動画聴解",
             "practical japanese", "実用日本語", "bahasa jepang praktis", "listening practice", "聴解練習")

# Syarat lulus. Kehadiran 80% dan nilai minimal B mengikuti contoh format MEXT, tugas dan ujian akhir ketentuan MANABI
NEED = {"material": 100, "attendance": 80, "grades": 70, "tasks": 90, "exam": 70}
MIN_ANSWERS = 20      # jawaban minimal per pelajaran sebelum bisa menjadi nilai sertifikat
MIN_EXAM = 20         # soal minimal supaya sebuah ujian bisa menjadi ujian akhir
MIN_HOUR = 20         # jawaban minimal sebelum satu bagian hari dinilai
MISS_DAYS = 30
BREAK = timedelta(minutes=30)   # jeda lebih lama dihitung hadir lagi
IDLE = timedelta(minutes=5)     # jeda lebih pendek masih dihitung waktu belajar, juga batas menyambung catatan waktu di halaman
MIN_PRESENCE = timedelta(minutes=5)
MAX_TALK = timedelta(hours=2)   # sesi Choukai yang lupa ditutup tidak dihitung lebih lama dari ini
MAX_MS = exam_prep.MAX_MS


def pct(a: int, b: int) -> int | None:
    return round(a * 100 / b) if b else None


@dataclass
class Answer:
    qid: uuid.UUID
    cat: Category
    ok: bool
    ms: int
    at: datetime
    day: date
    sid: uuid.UUID | None
    option: uuid.UUID | None
    helped: bool


@dataclass
class Task:
    day: date
    done: bool


@dataclass
class Sitting:
    """Satu sesi soal yang selesai."""
    id: uuid.UUID
    day: date
    sim: str | None        # jlpt | jft, None = kuis atau latihan
    exam: bool             # dikerjakan sebagai ujian, bukan latihan
    level: int | None
    right: int
    total: int
    cats: set[Category] = field(default_factory=set)
    package: uuid.UUID | None = None


@dataclass
class Stay:
    """Satu kali hadir, dengan waktu aktifnya."""
    start: datetime
    end: datetime
    active: timedelta
    activities: list[str]


@dataclass
class Facts:
    user: User
    tz: ZoneInfo
    today: date
    answers: list[Answer]
    sittings: list[Sitting]
    blanks: list[tuple[date, uuid.UUID, uuid.UUID, Category, bool]]
    tasks: list[Task]
    lessons: list[tuple[date, str]]
    days: dict[date, list[Stay]]  # hari belajar -> setiap kali hadir
    enrollments: list[Enrollment]

    def minutes(self, days: Iterable[date]) -> int:
        return round(sum((s.active for d in days for s in self.days[d]), timedelta()).total_seconds() / 60)

    @property
    def since(self) -> date | None:
        return min(self.days, default=None)


def subject_of(course: str) -> tuple[str, Category | None]:
    """Program asal dan pelajaran satu catatan kelas: "jft-kanji", "sensei-jlpt-grammar", atau "grammar"."""
    program = "jft" if course.startswith(("jft-", "sensei-jft-")) else "jlpt"
    return program, COURSES.get(course.rsplit("-", 1)[-1])


def stays(spans: list[tuple[datetime, datetime, str]], tz: ZoneInfo) -> dict[date, list[Stay]]:
    """Gabungkan semua kegiatan menjadi jam hadir per hari. Kegiatan yang bersamaan tidak dihitung dua kali."""
    found: dict[date, list[Stay]] = {}
    cur: Stay | None = None
    for start, end, kind in sorted(spans, key=lambda s: s[:2]):
        day = start.astimezone(tz).date()
        if cur is not None and start - cur.end <= BREAK and cur.start.astimezone(tz).date() == day:
            if start - cur.end <= IDLE:
                cur.active += max(timedelta(), end - cur.end)
            else:
                cur.active += end - start
            cur.end = max(cur.end, end)
            if kind not in cur.activities:
                cur.activities.append(kind)
        else:
            cur = Stay(start, end, end - start, [kind])
            found.setdefault(day, []).append(cur)
    return found


def attended(spans: list[tuple[datetime, datetime, str]], here: list[tuple[datetime, datetime, str]], tz: ZoneInfo) -> list[tuple[datetime, datetime, str]]:
    """Kegiatan belajar ditambah waktu di halaman belajar. Hanya membuka halaman sebentar belum dihitung hadir."""
    busy = {end.astimezone(tz).date() for _, end, _ in spans}
    stayed: dict[date, timedelta] = defaultdict(timedelta)
    for start, end, _ in here:
        stayed[start.astimezone(tz).date()] += end - start
    return spans + [p for p in here if (day := p[0].astimezone(tz).date()) in busy or stayed[day] >= MIN_PRESENCE]


def month_of_all(db: Session, zones: dict[uuid.UUID, ZoneInfo]) -> dict[uuid.UUID, tuple[datetime | None, int]]:
    """{siswa: (terakhir belajar, jumlah hari hadir bulan ini)} untuk ruang kendali. Aturan hadirnya sama dengan absensi,
    tetapi semua siswa dibaca sekaligus supaya daftarnya tetap cepat."""
    now = datetime.now(UTC)
    since = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0) - timedelta(days=2)
    last: dict[uuid.UUID, datetime] = {}
    spans: dict[uuid.UUID, list[tuple[datetime, datetime, str]]] = defaultdict(list)
    here: dict[uuid.UUID, list[tuple[datetime, datetime, str]]] = defaultdict(list)
    for owner, at in ((UserAnswer.user_id, UserAnswer.answered_at), (CardReview.user_id, CardReview.reviewed_at), (ClassNote.user_id, ClassNote.updated_at),
                      (ChoukaiAttempt.user_id, func.coalesce(ChoukaiAttempt.submitted_at, ChoukaiAttempt.started_at)), (StudyPresence.user_id, StudyPresence.last_at)):
        for uid, t in db.execute(select(owner, func.max(at)).where(owner.in_(zones)).group_by(owner)):
            last[uid] = max(last.get(uid, t), t)
    for uid, at, ms in db.execute(select(UserAnswer.user_id, UserAnswer.answered_at, UserAnswer.time_spent_ms)
                                  .where(UserAnswer.user_id.in_(zones), UserAnswer.answered_at >= since)):
        spans[uid].append((at - timedelta(milliseconds=min(ms or 0, MAX_MS)), at, "practice"))
    for uid, start, end in db.execute(select(ChoukaiAttempt.user_id, ChoukaiAttempt.started_at, ChoukaiAttempt.submitted_at)
                                      .where(ChoukaiAttempt.user_id.in_(zones), ChoukaiAttempt.started_at >= since)):
        spans[uid].append((start, max(start, min(end or start, start + MAX_TALK)), "listening"))
    for uid, t in db.execute(select(CardReview.user_id, CardReview.reviewed_at).where(CardReview.user_id.in_(zones), CardReview.reviewed_at >= since)):
        spans[uid].append((t, t, "cards"))
    for uid, *times in db.execute(select(ClassNote.user_id, ClassNote.created_at, ClassNote.updated_at, ClassNote.finished_at)
                                  .where(ClassNote.user_id.in_(zones), ClassNote.updated_at >= since)):
        spans[uid] += [(t, t, "class") for t in times if t and t >= since]
    for uid, start, end, kind in db.execute(select(StudyPresence.user_id, StudyPresence.started_at, StudyPresence.last_at, StudyPresence.activity)
                                            .where(StudyPresence.user_id.in_(zones), StudyPresence.last_at >= since)):
        here[uid].append((start, end, kind))
    out = {}
    for uid, tz in zones.items():
        first = now.astimezone(tz).date().replace(day=1)
        out[uid] = last.get(uid), sum(d >= first for d in stays(attended(spans[uid], here[uid], tz), tz))
    return out


def load(db: Session, user: User) -> Facts:
    tz = ZoneInfo(user.settings.timezone if user.settings else "Asia/Jakarta")

    def local(t: datetime) -> date:
        return t.astimezone(tz).date()

    today = local(datetime.now(UTC))
    sessions = {s.id: s for s in db.scalars(select(ExamSession).where(ExamSession.user_id == user.id))}
    spans: list[tuple[datetime, datetime, str]] = []
    answers: list[Answer] = []
    seen: dict[uuid.UUID, set[uuid.UUID]] = defaultdict(set)
    cats: dict[uuid.UUID, set[Category]] = defaultdict(set)
    for r in db.execute(select(UserAnswer.question_id, Question.category, UserAnswer.is_correct, UserAnswer.time_spent_ms, UserAnswer.answered_at,
                               UserAnswer.exam_session_id, UserAnswer.selected_option_id)
                        .join(Question, Question.id == UserAnswer.question_id).where(UserAnswer.user_id == user.id).order_by(UserAnswer.answered_at)):
        qid, cat, ok, ms, at, sid, option = r
        day, ms = local(at), min(ms or 0, MAX_MS)
        s = sessions.get(sid) if sid else None
        spans.append((at - timedelta(milliseconds=ms), at, "exam" if s and s.mode in (PracticeMode.MOCK, PracticeMode.EXAM) else "practice"))
        if s is not None:
            seen[s.id].add(qid)
            cats[s.id].add(cat)
            if s.status == ExamStatus.IN_PROGRESS and reveal_of(s) != "each":
                continue
        entry = ((s.config or {}).get("study") or {}).get(str(qid), {}) if s else {}
        answers.append(Answer(qid, cat, ok, ms, at, day, sid, option, entry_state(entry, ok) == "helped"))

    sittings: list[Sitting] = []
    closed: dict[uuid.UUID, ExamSession] = {}
    for s in sessions.values():
        if s.status not in (ExamStatus.SUBMITTED, ExamStatus.EXPIRED) or not s.submitted_at or not s.total_questions or not seen[s.id]:
            continue
        cfg = s.config or {}
        sim = "jlpt" if s.mode == PracticeMode.MOCK else "jft" if cfg.get("source") == "jft" and s.mode == PracticeMode.EXAM else None
        level = cfg.get("level") or (cfg.get("filters") or {}).get("level")
        sittings.append(Sitting(s.id, local(s.submitted_at), sim, s.mode in (PracticeMode.MOCK, PracticeMode.EXAM), int(level) if level else None,
                                s.correct_count or 0, s.total_questions, cats[s.id]))
        if reveal_of(s) != "each":
            closed[s.id] = s
    blanks = []
    if closed:
        for sid, qid, cat in db.execute(select(ExamSessionQuestion.session_id, ExamSessionQuestion.question_id, Question.category)
                                        .join(Question, Question.id == ExamSessionQuestion.question_id)
                                        .where(ExamSessionQuestion.session_id.in_(closed))):
            if qid not in seen[sid]:
                blanks.append((local(closed[sid].submitted_at), sid, qid, cat, closed[sid].mode == PracticeMode.MOCK))

    for a in db.scalars(select(ChoukaiAttempt).where(ChoukaiAttempt.user_id == user.id)):
        spans.append((a.started_at, max(a.started_at, min(a.submitted_at or a.started_at, a.started_at + MAX_TALK)), "listening"))
        if a.status == "submitted" and a.submitted_at and a.with_key:
            sittings.append(Sitting(a.id, local(a.submitted_at), None, a.mode == "exam", None, a.correct or 0, a.with_key, {L}, a.exam_id))
    for t in db.scalars(select(CardReview.reviewed_at).where(CardReview.user_id == user.id)):
        spans.append((t, t, "cards"))
    lessons = []
    for course, made, changed, done in db.execute(select(ClassNote.course, ClassNote.created_at, ClassNote.updated_at, ClassNote.finished_at)
                                                  .where(ClassNote.user_id == user.id)):
        for t in (made, changed, done):
            if t:
                spans.append((t, t, "class"))
        if done:
            lessons.append((local(done), course))
    here = [(p.started_at, p.last_at, p.activity) for p in db.scalars(select(StudyPresence).where(StudyPresence.user_id == user.id))]
    sittings.sort(key=lambda s: s.day)
    return Facts(user, tz, today, answers, sittings, blanks, _tasks(db, user, today), lessons, stays(attended(spans, here, tz), tz), enrollment.list_for_user(db, user.id))


def _tasks(db: Session, user: User, today: date) -> list[Task]:
    """Tugas semua rencana. Rencana lama hanya dihitung sampai rencana penggantinya dimulai."""
    plans = list(db.scalars(select(StudyPlan).where(StudyPlan.user_id == user.id).order_by(StudyPlan.created_at)))
    if not plans:
        return []
    tzname = planner_service._tz(user)[0]
    progress = planner_service._progress(db, user, tzname, min(p.starts_on for p in plans), today)
    ends = {p.id: n.starts_on for p, n in zip(plans, plans[1:], strict=False)}
    found = []
    for i in db.scalars(select(StudyPlanItem).where(StudyPlanItem.plan_id.in_([p.id for p in plans]), StudyPlanItem.scheduled_for <= today)):
        if i.plan_id in ends and i.scheduled_for >= ends[i.plan_id]:
            continue
        done = i.completed_at is not None or (i.target_count is not None and progress.get((i.scheduled_for, i.kind.value), 0) >= i.target_count)
        if done or i.scheduled_for < today:
            found.append(Task(i.scheduled_for, done))
    return found


# ------------------------------------------------------------------ rapor bulanan

def month_range(month: str) -> tuple[date, date]:
    first = date.fromisoformat(f"{month}-01")
    return first, (first + timedelta(days=32)).replace(day=1) - timedelta(days=1)


def months(f: Facts) -> list[str]:
    """Bulan yang bisa dibuka, terbaru dulu."""
    if not f.since:
        return [f"{f.today:%Y-%m}"]
    cur, found = f.today.replace(day=1), []
    while cur >= f.since.replace(day=1):
        found.append(f"{cur:%Y-%m}")
        cur = (cur - timedelta(days=1)).replace(day=1)
    return found


def _texts(db: Session, wanted: set[uuid.UUID]) -> tuple[dict[uuid.UUID, str], dict[uuid.UUID, dict[uuid.UUID, QuestionOption]]]:
    if not wanted:
        return {}, {}
    stems = dict(db.execute(select(Question.id, Question.stem_ja).where(Question.id.in_(wanted))).all())
    options: dict[uuid.UUID, dict[uuid.UUID, QuestionOption]] = defaultdict(dict)
    for o in db.scalars(select(QuestionOption).where(QuestionOption.question_id.in_(wanted))):
        options[o.question_id][o.id] = o
    return stems, options


def report(db: Session, f: Facts, month: str) -> out.Report:
    first, last = month_range(month)
    end = min(last, f.today)
    prev = (first - timedelta(days=1)).replace(day=1)

    def inside(d: date) -> bool:
        return first <= d <= end

    until = [a for a in f.answers if a.day <= end]
    now = [a for a in until if a.day >= first]
    old = [a for a in until if prev <= a.day < first]
    # Paket Choukai menyimpan jawabannya sendiri, jumlah benarnya ikut di pelajaran Choukai
    packages = [s for s in f.sittings if s.package and s.day <= end]
    subjects = []
    for c in CATS:
        mine, before = [a.ok for a in now if a.cat == c], [a.ok for a in old if a.cat == c]
        right, total, right0, total0 = sum(mine), len(mine), sum(before), len(before)
        if c == L:
            right += sum(s.right for s in packages if s.day >= first)
            total += sum(s.total for s in packages if s.day >= first)
            right0 += sum(s.right for s in packages if prev <= s.day < first)
            total0 += sum(s.total for s in packages if prev <= s.day < first)
        subjects.append(out.SubjectMonth(category=c, lessons=sum(1 for d, x in f.lessons if inside(d) and subject_of(x)[1] == c), answered=total,
                                         before=pct(right0, total0), now=pct(right, total)))

    days = {d for d in f.days if d <= end}
    here = sorted(d for d in days if d >= first)
    per_day = Tally(a.day for a in now)
    tasks = [t for t in f.tasks if t.day <= end]
    mine = [t for t in tasks if t.day >= first]
    sit = [s for s in f.sittings if s.day <= end]
    quizzes, sims = [s for s in sit if not s.sim], [s for s in sit if s.sim]

    def rate(found: list[Sitting]) -> int | None:
        found = [s for s in found if s.day >= first]
        return pct(sum(s.right for s in found), sum(s.total for s in found))

    history = []
    for m in reversed(months(f)):
        a, b = month_range(m)
        if a <= first:
            b = min(b, end)
            due = [t for t in tasks if a <= t.day <= b]
            history.append(out.MonthTotals(month=m, days=sum(a <= d <= b for d in days), tasks_done=sum(t.done for t in due), tasks=len(due),
                                           quizzes=sum(a <= s.day <= b for s in quizzes), simulations=sum(a <= s.day <= b for s in sims)))
    misses, recovered, count = _lookback(db, f, until, first, end)
    student = student_portal.get_by_user(db, f.user.id)
    settings = f.user.settings
    target = settings.target_jlpt_level if settings else None
    return out.Report(
        student=out.Student(name=student.full_name if student else f.user.display_name, student_id=student.student_id if student else None),
        month=month, starts_on=first, ends_on=end, since=f.since, target_exam_date=settings.target_exam_date if settings else None,
        target_level=target or (int(student.target_level[1:]) if student else None), subjects=subjects,
        attendance=out.Counter(total=len(days), month=len(here)),
        tasks=out.Counter(total=sum(t.done for t in tasks), of=len(tasks), month=sum(t.done for t in mine), month_of=len(mine)),
        quizzes=out.Counter(total=len(quizzes), month=sum(s.day >= first for s in quizzes), rate=rate(quizzes)),
        simulations=out.Counter(total=len(sims), month=sum(s.day >= first for s in sims), rate=rate(sims)),
        days=[out.DayMark(date=d, minutes=f.minutes([d]), answered=per_day[d]) for d in here],
        minutes=f.minutes(here), answered=len(now), streak=compute_streak(days, end)[0], misses=misses, recovered=recovered, recovered_total=count,
        results=[out.Simulation(date=s.day, exam=s.sim, level=s.level, pct=pct(s.right, s.total) or 0) for s in sims][-8:], history=history[-6:],
        programs=[out.ProgramRow(program=e.program, level=e.level, started_on=_started(f, e), done=0, total=0)
                  for e in f.enrollments if e.status == EnrollmentStatus.ACTIVE and _started(f, e) <= end])


def _lookback(db: Session, f: Facts, until: list[Answer], first: date, end: date) -> tuple[list[out.MissKind], list[out.Recovered], int]:
    """Sebab jawaban salah 30 hari terakhir, dan soal yang dulu salah lalu benar tanpa bantuan di bulan ini."""
    start = end - timedelta(days=MISS_DAYS - 1)
    found: dict[str, list[Answer]] = {k: [] for k in ("forgot", "blank", "repeat", "first")}
    history: dict[uuid.UUID, list[Answer]] = defaultdict(list)
    healed: dict[uuid.UUID, tuple[Answer, Answer]] = {}
    for a in until:
        past = history[a.qid]
        if not a.ok and a.day >= start:
            found["forgot" if any(p.ok for p in past) else "repeat" if past else "first"].append(a)
        wrong = next((p for p in reversed(past) if not p.ok), None)
        if a.ok and not a.helped and wrong and first <= a.day <= end:
            healed.setdefault(a.qid, (wrong, a))
        elif not a.ok:
            healed.pop(a.qid, None)
        past.append(a)
    blank = [b for b in f.blanks if start <= b[0] <= end]
    fixed = sorted(healed.values(), key=lambda p: p[1].at, reverse=True)
    top = {k: v[-1] for k, v in found.items() if v}
    wanted = {a.qid for a in top.values()} | {a.qid for _, a in fixed[:3]} | ({blank[-1][2]} if blank else set())
    stems, options = _texts(db, wanted)
    mocks = {s.id for s in f.sittings if s.sim == "jlpt"}

    def right(qid: uuid.UUID) -> str | None:
        return next((o.text_ja for o in options.get(qid, {}).values() if o.is_correct), None)

    misses = []
    for kind, wrongs in found.items():
        if kind == "blank":
            x = blank[-1] if blank else None
            misses.append(out.MissKind(kind=kind, count=len(blank), category=x[3], stem=stems.get(x[2]), right=right(x[2]), session_id=x[1], mock=x[4])
                          if x else out.MissKind(kind=kind, count=0))
        elif kind in top:
            a = top[kind]
            o = options.get(a.qid, {}).get(a.option) if a.option else None
            misses.append(out.MissKind(kind=kind, count=len(wrongs), category=a.cat, stem=stems.get(a.qid), mine=o.text_ja if o else None,
                                       right=right(a.qid), session_id=a.sid, mock=a.sid in mocks))
        else:
            misses.append(out.MissKind(kind=kind, count=0))
    done = [out.Recovered(stem=stems.get(a.qid, ""), answer=right(a.qid) or "", category=a.cat, wrong_on=w.day, right_on=a.day) for w, a in fixed[:3]]
    return misses, done, len(fixed)


# ------------------------------------------------------------------ program dan syarat lulus

def _started(f: Facts, e: Enrollment) -> date:
    return (e.activated_at or e.created_at).astimezone(f.tz).date()


class _Library:
    """Jumlah materi per program, dihitung sekali untuk semua enrollment."""

    def __init__(self, db: Session, f: Facts):
        self.db, self.f = db, f
        self._levels: dict[Category, dict[int, tuple[int, int]]] | None = None
        self._talks: list[tuple[uuid.UUID, str, int | None]] | None = None
        self._jft: set[uuid.UUID] | None = None
        self._question_levels: dict[uuid.UUID, int | None] | None = None

    def levels(self) -> dict[Category, dict[int, tuple[int, int]]]:
        """Dipelajari dan seluruhnya per level. Dipelajari = statusnya sudah ditandai siswa, tidak harus dikuasai."""
        if self._levels is None:
            db, user = self.db, self.f.user
            self._levels = {
                K: {x.level: (x.studied, x.total) for x in kanji_library_service.overview(db, user).levels if x.level},
                V: {x.level: (x.mastered + x.learning, x.database_total) for x in vocab_service.overview(db, user).levels},
                G: {x.level: (x.mastered + x.familiar + x.learning, x.total) for x in grammar_service.facets(db, user).levels if x.level},
            }
        return self._levels

    def talks(self) -> list[tuple[uuid.UUID, str, int | None]]:
        """Paket Choukai yang tayang: workplace, practical, atau jlpt."""
        if self._talks is None:
            self._talks = []
            for x in choukai_catalog(self.db, self.f.user).items:
                name = f"{x.title} {x.description or ''} {x.source_label or ''}".lower()
                kind = "workplace" if any(k in name for k in WORKPLACE) else "practical" if any(k in name for k in PRACTICAL) else "jlpt"
                self._talks.append((x.id, kind, x.jlpt_level))
        return self._talks

    def jft(self) -> set[uuid.UUID]:
        if self._jft is None:
            ids = {a.qid for a in self.f.answers}
            self._jft = set(self.db.scalars(select(Question.id).where(Question.id.in_(ids), exam_program.is_jft(self.db)))) if ids else set()
        return self._jft

    def question_levels(self) -> dict[uuid.UUID, int | None]:
        if self._question_levels is None:
            ids = {a.qid for a in self.f.answers}
            self._question_levels = dict(self.db.execute(select(Question.id, question_level()).where(Question.id.in_(ids))).all()) if ids else {}
        return self._question_levels


def _materials(lib: _Library, e: Enrollment, level: int | None) -> list[out.MaterialCount]:
    f = lib.f
    if e.program in ("daily", "business"):
        want = "workplace" if e.program == "business" else "practical"
        ids = {i for i, kind, _ in lib.talks() if kind == want}
        return [out.MaterialCount(key="package", done=len(ids & {s.package for s in f.sittings}), total=len(ids))]
    if e.program == "jft":
        ids, _ = exam_prep._pool(lib.db, f.user, "jft", 5)
        kinds = dict(lib.db.execute(select(Question.id, Question.category).where(Question.id.in_(ids))).all()) if ids else {}
        seen = {a.qid for a in f.answers}
        return [out.MaterialCount(key=c.value, done=sum(1 for q, k in kinds.items() if k == c and q in seen), total=n)
                for c in CATS if (n := sum(k == c for k in kinds.values()))]
    found = []
    for c in [c for c in subjects_of(e.program) if c in (K, V, G)]:
        rows = [x for lv, x in lib.levels()[c].items() if level is None or lv == level]
        found.append(out.MaterialCount(key=c.value, done=sum(min(a, b) for a, b in rows), total=sum(b for _, b in rows)))
    return found


def _answers_of(lib: _Library, e: Enrollment, level: int | None, start: date) -> list[Answer]:
    """Jawaban yang termasuk program ini sejak dimulai."""
    f = lib.f
    if e.program in ("daily", "business"):
        return []  # nilainya dari paket Choukai kategori program ini
    mine = [a for a in f.answers if a.day >= start and a.cat in subjects_of(e.program)]
    if e.program == "jft":
        return [a for a in mine if a.qid in lib.jft()]
    levels, session_level = lib.question_levels(), {s.id: s.level for s in f.sittings}
    return [a for a in mine if a.qid not in lib.jft() and (level is None or (levels.get(a.qid) or session_level.get(a.sid)) == level)]


def _packages_of(lib: _Library, e: Enrollment, level: int | None, start: date) -> list[Sitting]:
    kinds = {"daily": {i for i, k, _ in lib.talks() if k == "practical"}, "business": {i for i, k, _ in lib.talks() if k == "workplace"},
             "jlpt": {i for i, k, lv in lib.talks() if k == "jlpt" and lv == level}}.get(e.program, set()) if any(s.package for s in lib.f.sittings) else set()
    return [s for s in lib.f.sittings if s.package in kinds and s.day >= start]


def _final_exam(f: Facts, e: Enrollment, level: int | None, start: date, packages: list[Sitting]) -> Sitting | None:
    """Ujian akhir = ujian terbaik yang sesuai programnya sejak program dimulai."""
    if e.program in ("daily", "business"):
        fits = [s for s in packages if s.exam]
    elif e.program in COURSES:
        fits = [s for s in f.sittings if s.exam and not s.sim and s.cats == set(subjects_of(e.program)) and (level is None or s.level == level)]
    else:
        fits = [s for s in f.sittings if s.sim == e.program and (e.program == "jft" or s.level == level)]
    fits = [s for s in fits if s.day >= start and s.total >= MIN_EXAM]
    return max(fits, key=lambda s: (s.right / s.total, s.day), default=None)


@dataclass
class Standing:
    progress: out.ProgramProgress
    exam: Sitting | None
    content: dict


def standing(db: Session, f: Facts, lib: _Library, e: Enrollment, student) -> Standing:
    start = _started(f, e)
    text = e.level or (student.target_level if e.program == "jlpt" and student else None)
    level = int(text[1:]) if text else None
    materials = _materials(lib, e, level)
    answers, packages = _answers_of(lib, e, level, start), _packages_of(lib, e, level, start)
    latest = {a.qid: a for a in answers}
    last_talk = {s.package: s for s in packages}
    lessons: Tally[Category | None] = Tally()
    for d, course in f.lessons:
        origin, cat = subject_of(course)
        if d >= start and (e.program == origin or COURSES.get(e.program) == cat and cat or e.program in ("daily", "business") and cat == L):
            lessons[cat if cat in subjects_of(e.program) else None] += 1
    subjects = []
    for c in subjects_of(e.program):
        got = [a.ok for a in latest.values() if a.cat == c]
        right, total = sum(got), len(got)
        if c == L:
            right += sum(s.right for s in last_talk.values())
            total += sum(s.total for s in last_talk.values())
        subjects.append(out.SubjectResult(category=c, lessons=lessons[c], answered=total, score=pct(right, total)))

    days = [d for d in f.days if d >= start]
    tasks = [t for t in f.tasks if t.day >= start]
    planned = {t.day for t in tasks}
    attended = len(planned & set(days))
    done, total = sum(m.done for m in materials), sum(m.total for m in materials)
    exam = _final_exam(f, e, level, start, packages)
    lowest = min((s.score for s in subjects if s.score is not None), default=None)
    enough = all(s.answered >= MIN_ANSWERS for s in subjects)

    def need(key: str, value: int | None, a: int, b: int, reason: str | None) -> out.Requirement:
        return out.Requirement(key=key, need=NEED[key], value=value, done=a, total=b, met=value is not None and reason is None and value >= NEED[key], reason=reason)

    hit = sum(t.done for t in tasks)
    requirements = [
        # Dibulatkan ke bawah: 99,6% belum berarti semua materi sudah dipelajari
        need("material", done * 100 // total if total else None, done, total, None if total else "no_material"),
        need("attendance", pct(attended, len(planned)), attended, len(planned), None if planned else "no_plan"),
        need("grades", lowest, sum((s.score or 0) >= NEED["grades"] and s.answered >= MIN_ANSWERS for s in subjects), len(subjects), None if enough else "few_answers"),
        need("tasks", pct(hit, len(tasks)), hit, len(tasks), None if tasks else "no_plan"),
        need("exam", pct(exam.right, exam.total) if exam else None, exam.right if exam else 0, exam.total if exam else 0, None if exam else "no_exam"),
    ]
    sits = [s for s in f.sittings if s.day >= start]
    drills = [s for s in sits if not s.sim]
    progress = out.ProgramProgress(
        enrollment_id=e.id, program=e.program, level=text, status=e.status.value, started_on=start,
        expires_on=e.expires_at.astimezone(f.tz).date() if e.expires_at else None, materials=materials, done=done, total=total,
        lessons=sum(lessons.values()), subjects=subjects, requirements=requirements,
        eligible=e.status == EnrollmentStatus.ACTIVE and all(r.met for r in requirements))
    return Standing(progress, exam, {
        "program": e.program, "level": text, "started_on": start, "finished_on": f.today, "lessons": progress.lessons,
        "minutes": f.minutes(days), "days": len(days), "attended": attended, "scheduled": len(planned),
        "attendance_pct": pct(attended, len(planned)), "tasks_done": hit, "tasks": len(tasks), "quizzes": len(drills),
        "quiz_pct": pct(sum(s.right for s in drills), sum(s.total for s in drills)), "simulations": sum(1 for s in sits if s.sim),
        "exam_pct": pct(exam.right, exam.total) if exam else None, "exam_questions": exam.total if exam else 0, "exam_on": exam.day if exam else None,
        "lowest": lowest, "subjects": subjects})


# ------------------------------------------------------------------ sertifikat dan tautan

def qr(path: str) -> str:
    """Jalur SVG kode QR alamat MANABI, satu modul = satu satuan. Pinggirannya digambar halaman."""
    code = segno.make(f"{get_settings().public_app_url.rstrip('/')}{path}", error="m", micro=False)
    buf = io.BytesIO()
    code.save(buf, kind="svg", border=0, xmldecl=False, svgns=False, svgclass=None, lineclass=None, omitsize=True)
    svg = buf.getvalue().decode()
    size = code.symbol_size(border=0)[0]
    return f"{size}|{svg.split(' d=\"', 1)[1].split('\"', 1)[0]}"


def certificate_out(c: Certificate, *, public: bool = False) -> out.CertificateOut:
    return out.CertificateOut(number=f"MNB-S-{c.issued_on:%y}-{c.serial:05d}", code=c.code, issued_on=c.issued_on, birth_date=None if public else c.birth_date,
                              qr=qr(f"/sertifikat/{c.code}"), content=out.CertificateContent.model_validate(c.content))


def issue(db: Session, user: User, body: out.CertificateIn) -> out.CertificateOut:
    """Terbitkan sertifikat setelah semua syaratnya dihitung ulang di server. Satu enrollment satu sertifikat."""
    def existing() -> Certificate | None:
        return db.scalar(select(Certificate).where(Certificate.enrollment_id == body.enrollment_id, Certificate.user_id == user.id))

    if (old := existing()) is not None:
        return certificate_out(old)
    f = load(db, user)
    e = next((x for x in f.enrollments if x.id == body.enrollment_id), None)
    if e is None:
        raise _err(404, "enrollment_not_found", "Program tidak ditemukan")
    if body.birth_date and not date(1900, 1, 1) <= body.birth_date < f.today:
        raise _err(422, "bad_birth_date", "Tanggal lahir tidak valid")
    student = student_portal.get_by_user(db, user.id)
    st = standing(db, f, _Library(db, f), e, student)
    if not st.progress.eligible:
        raise _err(409, "not_eligible", "Syarat lulus program ini belum lengkap.")
    content = out.CertificateContent(name=student.full_name if student else user.display_name, name_kana=body.name_kana,
                                     student_id=student.student_id if student else None, **st.content)
    row = Certificate(user_id=user.id, enrollment_id=e.id, code=secrets.token_urlsafe(12), issued_on=f.today, birth_date=body.birth_date,
                      content=content.model_dump(mode="json"))
    try:
        with db.begin_nested():
            db.add(row)
    except IntegrityError:  # tombol ditekan dua kali
        return certificate_out(existing())
    db.flush()
    db.refresh(row)
    audit.record(db, "certificate.issued", user.id, "certificate", str(row.id), meta={"program": e.program, "level": st.progress.level})
    db.commit()
    return certificate_out(row)


def share_out(db: Session, user: User) -> out.ShareOut:
    s = db.get(ReportShare, user.id)
    return out.ShareOut(code=s.code, qr=qr(f"/rapor/{s.code}")) if s else out.ShareOut()


def set_share(db: Session, user: User, on: bool) -> out.ShareOut:
    """Nyalakan atau matikan tautan rapor. Dinyalakan lagi = kode baru, tautan lama tetap mati."""
    s = db.get(ReportShare, user.id)
    if on and s is None:
        db.add(ReportShare(user_id=user.id, code=secrets.token_urlsafe(12)))
    elif not on and s is not None:
        db.delete(s)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
    return share_out(db, user)


def checked_month(f: Facts, month: str | None) -> str:
    known = months(f)
    if month and month not in known:
        raise _err(404, "no_report", "Belum ada rapor untuk bulan itu.")
    return month or known[0]


def full_report(db: Session, f: Facts, month: str, programs: list[out.ProgramProgress] | None = None) -> out.Report:
    r = report(db, f, month)
    if programs is None:
        lib, student = _Library(db, f), student_portal.get_by_user(db, f.user.id)
        programs = [standing(db, f, lib, e, student).progress for e in f.enrollments if e.status == EnrollmentStatus.ACTIVE]
    known = {(p.program, p.started_on): p for p in programs}
    for row in r.programs:
        if p := known.get((row.program, row.started_on)):
            row.done, row.total, row.level = p.done, p.total, p.level
    return r


def shared_report(db: Session, code: str, month: str | None) -> out.PublicReport:
    s = db.scalar(select(ReportShare).where(ReportShare.code == code))
    user = db.get(User, s.user_id) if s else None
    if user is None or not user.is_active:
        raise _err(404, "not_found", "Rapor ini tidak ada atau tautannya sudah dimatikan pemiliknya.")
    f = load(db, user)
    r = full_report(db, f, checked_month(f, month))
    # Contoh soal dan sesinya hanya untuk siswa sendiri
    r.misses = [out.MissKind(kind=m.kind, count=m.count) for m in r.misses]
    return out.PublicReport(report=r, months=months(f), qr=qr(f"/rapor/{code}?month={r.month}"))


def public_certificate(db: Session, code: str) -> out.CertificateOut:
    c = db.scalar(select(Certificate).where(Certificate.code == code))
    if c is None:
        raise _err(404, "not_found", "Sertifikat dengan kode ini tidak ada di MANABI.")
    return certificate_out(c, public=True)


# ------------------------------------------------------------------ absensi

def class_entry(db: Session, user: User, course: str) -> out.ClassEntry:
    """Tombol masuk di halaman program (docs/166): siswa yang programnya memuat pelajaran ini, dan pernah tidaknya ia membuka kelasnya.
    Akun official tidak dihitung sebagai siswa."""
    enrolled = user.role != UserRole.ADMIN and any(
        e.status == EnrollmentStatus.ACTIVE and COURSES[course] in subjects_of(e.program) for e in enrollment.list_for_user(db, user.id))
    # Catatan kelas dan status pola menandai siswa yang sudah belajar sebelum class_starts ada
    started = enrolled and any(db.scalar(select(q.exists())) for q in (
        select(ClassStart).where(ClassStart.user_id == user.id, ClassStart.course == course),
        select(ClassNote).where(ClassNote.user_id == user.id, ClassNote.course == course),
        select(GrammarUserState).where(GrammarUserState.user_id == user.id),
    ))
    return out.ClassEntry(enrolled=enrolled, started=started)


def ping(db: Session, user: User, activity: str, course: str | None = None) -> None:
    """Dikirim halaman belajar setiap menit selama dipakai. Memperpanjang rentang terakhir, atau membuka rentang baru."""
    now = datetime.now(UTC)
    last = db.scalar(select(StudyPresence).where(StudyPresence.user_id == user.id).order_by(StudyPresence.last_at.desc()).limit(1).with_for_update())
    if last is not None and last.activity == activity and now - last.last_at <= IDLE:
        last.last_at = now
    else:
        db.add(StudyPresence(user_id=user.id, activity=activity, started_at=now, last_at=now))
    if course:
        db.execute(insert(ClassStart).values(user_id=user.id, course=course).on_conflict_do_nothing())
    db.commit()


def attendance(db: Session, user: User) -> out.Attendance:
    """Absensi lengkap sejak mulai belajar: setiap hari hadir dengan jamnya, dan hari berjadwal yang tidak dihadiri."""
    f = load(db, user)
    student = student_portal.get_by_user(db, user.id)
    answered, right, lessons = Tally(a.day for a in f.answers), Tally(a.day for a in f.answers if a.ok), Tally(d for d, _ in f.lessons)
    planned = {t.day for t in f.tasks}
    days = []
    for d in sorted({*f.days, *planned}, reverse=True):
        here = f.days.get(d, [])
        if not here and d == f.today:
            continue
        days.append(out.AttendanceDay(date=d, status="present" if here else "absent", planned=d in planned, minutes=f.minutes([d]) if here else 0,
                                      answered=answered[d], right=right[d], lessons=lessons[d], visits=[
                                          out.Visit(start=s.start.astimezone(f.tz), end=s.end.astimezone(f.tz), minutes=round(s.active.total_seconds() / 60),
                                                    activities=s.activities) for s in here]))
    return out.Attendance(student=out.Student(name=student.full_name if student else user.display_name, student_id=student.student_id if student else None),
                          timezone=f.tz.key, today=f.today, since=f.since, present=len(f.days), planned=len(planned), attended=len(planned & set(f.days)),
                          minutes=f.minutes(f.days), days=days)


def students(db: Session) -> list[out.Student]:
    """Daftar siswa untuk absensi, hanya untuk akun official."""
    return [out.Student(name=n, student_id=i) for n, i in db.execute(select(StudentAccount.full_name, StudentAccount.student_id).order_by(StudentAccount.full_name))]


def student_attendance(db: Session, student_id: str) -> out.Attendance:
    s = db.scalar(select(StudentAccount).where(StudentAccount.student_id == student_portal.normalize_student_id(student_id)))
    if s is None:
        raise _err(404, "not_found", "ID Siswa tidak ditemukan")
    return attendance(db, s.user)


# ------------------------------------------------------------------ halaman

def overview(db: Session, user: User) -> out.MyLearning:
    f = load(db, user)
    lib, student = _Library(db, f), student_portal.get_by_user(db, user.id)
    certificates = {c.enrollment_id: c for c in db.scalars(select(Certificate).where(Certificate.user_id == user.id))}
    programs = []
    for e in f.enrollments:
        if e.status == EnrollmentStatus.ACTIVE or e.id in certificates:
            p = standing(db, f, lib, e, student).progress
            p.certificate = certificate_out(certificates[e.id]) if e.id in certificates else None
            programs.append(p)
    programs.sort(key=lambda p: p.started_on)

    parts: dict[str, list[bool]] = {"morning": [], "day": [], "evening": []}
    for a in f.answers:
        h = a.at.astimezone(f.tz).hour
        parts["morning" if 4 <= h < 11 else "day" if 11 <= h < 18 else "evening"].append(a.ok)
    limit = datetime.combine(f.today + timedelta(days=7), time.min, f.tz)
    due: Tally[date] = Tally()
    for t in db.scalars(select(LearningProgress.due_at).where(LearningProgress.user_id == user.id, LearningProgress.due_at < limit)):
        due[max(f.today, t.astimezone(f.tz).date())] += 1
    words = db.execute(select(StudyCard.term, StudyCard.reading, StudyCard.kind).join(LearningProgress, LearningProgress.item_id == StudyCard.id)
                       .where(StudyCard.user_id == user.id, LearningProgress.user_id == user.id, LearningProgress.due_at < limit)
                       .order_by(LearningProgress.due_at).limit(4)).all()
    last = db.scalar(select(ClassNote).where(ClassNote.user_id == user.id, ~ClassNote.lesson_key.startswith("study:"))
                     .order_by(ClassNote.updated_at.desc()).limit(1))
    kinds = dict(db.execute(select(StudyCard.kind, func.count()).where(StudyCard.user_id == user.id).group_by(StudyCard.kind)).all())
    notes = db.scalar(select(func.count()).select_from(ClassNote).where(ClassNote.user_id == user.id, ClassNote.saved_at.is_not(None))) or 0
    marks = db.scalar(select(func.count()).select_from(Bookmark).where(Bookmark.user_id == user.id)) or 0
    return out.MyLearning(
        report=full_report(db, f, checked_month(f, None), programs), months=months(f), programs=programs,
        hours=[out.HourStat(part=k, answered=len(v), pct=pct(sum(v), len(v)) if len(v) >= MIN_HOUR else None) for k, v in parts.items()],
        due=[out.DueDay(date=d, count=due[d]) for d in (f.today + timedelta(days=i) for i in range(7))],
        due_words=[out.DueWord(term=t, reading=r, kind=k.value) for t, r, k in words],
        due_vocabulary=len(card_review_log.due_cards(db, user.id, StudyCardKind.VOCABULARY)),
        due_kanji=len(card_review_log.due_cards(db, user.id, StudyCardKind.KANJI)),
        last_lesson=out.LastLesson(title=last.title, href=last.href, at=last.updated_at) if last else None,
        shelf=out.Shelf(lessons=len(f.lessons), notes=notes, words=kinds.get(StudyCardKind.VOCABULARY, 0), kanji=kinds.get(StudyCardKind.KANJI, 0), bookmarks=marks),
        share=share_out(db, user))

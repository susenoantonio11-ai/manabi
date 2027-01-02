import uuid

from fastapi import APIRouter, Query, status
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.models.enums import Category
from app.models.learning import ExamSessionQuestion
from app.schemas.exam_setup import PackagesOut, SavedSet, SetupIn, SetupPlan, SetupStarted
from app.schemas.practice import (
    AnalysisIn, AnswerIn, AvailabilityOut, ClassHistoryOut, MarkIn, PracticeCountOut, MockAvailabilityOut, MockBlueprintsOut, MockCreate, MockScope,
    GuardIn, GuardOut, OpenPartIn, ParticipantsOut, PracticeCreate, PrepExam, PrepMissesOut, PrepOut, PrepSessionIn, PrepSessionOut, QuestionReportIn, SessionBrief, SessionOut, StudyHintIn, StudyHintsOut,
    StudyQuestionIn, StudyRetryIn, StudyScriptOut, TickIn, TimerOut,
)
from app.schemas.material_practice import ClozeOut, MaterialKind, MaterialOverview, MaterialScope, MaterialScore, MaterialStart
from app.services import exam_guard, exam_prep, exam_program, exam_setup, material_practice, mock_blueprint, question_reports, study_room
from app.services import mock_exam_service as mock
from app.services import practice_service as svc

router = APIRouter(prefix="/practice", tags=["practice"])


@router.get("/availability", response_model=AvailabilityOut)
def availability(user: CurrentUser, db: DbSession, include_unverified_keys: bool = False):
    return svc.availability(db, user, include_unverified_keys)


@router.post("/count", response_model=PracticeCountOut)
def count(body: PracticeCreate, user: CurrentUser, db: DbSession):
    """Pratinjau jumlah soal yang cocok sebelum sesi dibuat (mode + semua filter)."""
    return svc.count_matching(db, user, body)


@router.get("/sessions", response_model=list[SessionBrief])
def sessions(user: CurrentUser, db: DbSession, limit: int = Query(default=30, ge=1, le=100)):
    return svc.list_sessions(db, user, limit)


@router.get("/class-history", response_model=ClassHistoryOut)
def class_history(user: CurrentUser, db: DbSession, category: Category, level: int | None = Query(default=None, ge=1, le=5)):
    """Riwayat dan rata-rata latihan satu kelas (kategori + level), hanya milik akun yang login."""
    return svc.class_history(db, user, category, level)


@router.post("/sessions", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
def create(body: PracticeCreate, user: CurrentUser, db: DbSession):
    s = svc.create_practice(db, user, body)
    db.commit()
    return svc.session_out(db, user, s)


@router.get("/prep", response_model=PrepOut)
def prep(user: CurrentUser, db: DbSession, exam: PrepExam = "jlpt", level: int = Query(default=5, ge=1, le=5)):
    """Halaman Persiapan (docs/129): jumlah soal per 問題 dengan hasil terakhirnya, dan analisisnya. Tanpa isi soal dan kunci."""
    return exam_prep.overview(db, user, exam, level)


@router.get("/prep/misses", response_model=PrepMissesOut)
def prep_misses(user: CurrentUser, db: DbSession, exam: PrepExam = "jlpt", level: int = Query(default=5, ge=1, le=5),
                category: list[Category] = Query(default=[]), limit: int = Query(default=3, ge=1, le=100)):
    return exam_prep.misses(db, user, exam, level, category, limit)


@router.post("/prep/session", response_model=PrepSessionOut, status_code=status.HTTP_201_CREATED)
def prep_session(body: PrepSessionIn, user: CurrentUser, db: DbSession):
    s = exam_prep.start(db, user, body)
    first = db.scalar(select(ExamSessionQuestion.question_id).where(ExamSessionQuestion.session_id == s.id, ExamSessionQuestion.position == 1))
    db.commit()
    return PrepSessionOut(session_id=s.id, question_id=first)


@router.get("/material/exams", response_model=list[exam_program.Exam])
def material_exams(user: CurrentUser, db: DbSession):
    """Ujian yang soalnya boleh dikerjakan di Latihan per materi, menurut program siswa."""
    return exam_program.exams_of(db, user)


@router.post("/material/overview", response_model=MaterialOverview)
def material_overview(body: MaterialScope, user: CurrentUser, db: DbSession):
    """Latihan per materi di Smart Classroom (docs/128): jumlah soal per bentuk dan asalnya, tanpa kunci jawaban."""
    return material_practice.overview(db, user, body)


@router.post("/material/start", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
def material_start(body: MaterialStart, user: CurrentUser, db: DbSession):
    s = material_practice.start(db, user, body)
    db.commit()
    return svc.session_out(db, user, s)


@router.get("/material/scores", response_model=list[MaterialScore])
def material_scores(user: CurrentUser, db: DbSession, kind: MaterialKind):
    return material_practice.scores(db, user, kind)


@router.get("/material/cloze/{gid}", response_model=ClozeOut)
def material_cloze(gid: uuid.UUID, user: CurrentUser, db: DbSession):
    return material_practice.cloze(db, user, gid)


@router.get("/mock/blueprints", response_model=MockBlueprintsOut)
def mock_blueprints(user: CurrentUser):
    """Struktur dan waktu kelima level, N1 sampai N5."""
    return MockBlueprintsOut(version=mock_blueprint.BLUEPRINT_VERSION,
                             levels=[mock_blueprint.blueprint(level) for level in sorted(mock_blueprint.TIMED)])


@router.post("/mock/availability", response_model=MockAvailabilityOut)
def mock_availability(body: MockScope, user: CurrentUser, db: DbSession):
    return mock.availability(db, user, body)


@router.post("/mock", response_model=SessionOut, status_code=status.HTTP_201_CREATED)
def create_mock(body: MockCreate, user: CurrentUser, db: DbSession):
    s = mock.create(db, user, body)
    db.commit()
    return svc.session_out(db, user, s)


@router.post("/sessions/{sid}/tick", response_model=TimerOut)
def tick(sid: uuid.UUID, body: TickIn, user: CurrentUser, db: DbSession):
    """Detak timer mock per bagian. resume=true saat halaman ujian dibuka lagi (waktu selama pergi tidak dihitung)."""
    s = svc.own(db, user, sid)
    if not mock.is_v2(s):
        raise svc._err(422, "not_sectioned", "Sesi ini tidak memakai timer per bagian.")
    mock.tick(db, user, s, resume=body.resume)
    db.commit()
    return mock.timer_out(s)


@router.post("/sessions/{sid}/next-section", response_model=SessionOut)
def next_section(sid: uuid.UUID, user: CurrentUser, db: DbSession):
    s = svc.own(db, user, sid)
    mock.next_section(db, user, s)
    db.commit()
    return svc.session_out(db, user, s)


@router.get("/sessions/{sid}/participants", response_model=ParticipantsOut)
def participants(sid: uuid.UUID, user: CurrentUser, db: DbSession):
    return mock.participants(db, user, svc.own(db, user, sid))


@router.post("/sessions/{sid}/report", status_code=status.HTTP_204_NO_CONTENT)
def report_question(sid: uuid.UUID, body: QuestionReportIn, user: CurrentUser, db: DbSession):
    question_reports.report(db, user, svc.own(db, user, sid), body)
    db.commit()


@router.post("/sessions/{sid}/analysis", response_model=SessionOut)
def analysis(sid: uuid.UUID, user: CurrentUser, db: DbSession, body: AnalysisIn | None = None):
    s = svc.own(db, user, sid)
    mock.analyze(db, user, s, body.lang if body else "id")
    db.commit()
    return svc.session_out(db, user, s)


@router.get("/sessions/{sid}", response_model=SessionOut)
def get_session(sid: uuid.UUID, user: CurrentUser, db: DbSession):
    s = svc.own(db, user, sid)
    if svc.expire_if_needed(db, user, s):
        db.commit()
    return svc.session_out(db, user, s)


@router.post("/sessions/{sid}/answers", response_model=SessionOut)
def answer(sid: uuid.UUID, body: AnswerIn, user: CurrentUser, db: DbSession):
    s = svc.own(db, user, sid)
    svc.answer(db, user, s, body.question_id, body.option_id, body.time_spent_ms)
    if body.heard:
        study_room.mark_heard(db, s, body.question_id, body.heard)
    db.commit()
    return svc.session_out(db, user, s)


@router.post("/sessions/{sid}/mark", response_model=SessionOut)
def mark(sid: uuid.UUID, body: MarkIn, user: CurrentUser, db: DbSession):
    s = svc.own(db, user, sid)
    svc.mark(db, s, body.question_id, body.marked)
    db.commit()
    return svc.session_out(db, user, s)


@router.post("/sessions/{sid}/study/help", response_model=SessionOut)
def study_help(sid: uuid.UUID, body: StudyQuestionIn, user: CurrentUser, db: DbSession):
    """Ruang Belajar: siswa membuka hiragana, terjemahan, kamus, atau Sensei sebelum menjawab (docs/127)."""
    s = svc.own(db, user, sid)
    study_room.mark_help(db, s, body.question_id)
    db.commit()
    return svc.session_out(db, user, s)


@router.post("/sessions/{sid}/study/hint", response_model=StudyHintsOut)
def study_hint(sid: uuid.UUID, body: StudyHintIn, user: CurrentUser, db: DbSession):
    found, total = study_room.hints(db, svc.own(db, user, sid), body.question_id, body.step, body.lang)
    db.commit()
    return {"hints": found, "total": total}


@router.post("/sessions/{sid}/study/script", response_model=StudyScriptOut)
def study_script(sid: uuid.UUID, body: StudyQuestionIn, user: CurrentUser, db: DbSession):
    text = study_room.script(db, svc.own(db, user, sid), body.question_id)
    db.commit()
    return {"text": text}


@router.post("/sessions/{sid}/study/retry", response_model=SessionOut)
def study_retry(sid: uuid.UUID, body: StudyRetryIn, user: CurrentUser, db: DbSession):
    s = svc.own(db, user, sid)
    study_room.retry(db, s, body.question_id, body.option_id, body.helped)
    db.commit()
    return svc.session_out(db, user, s)


@router.post("/sessions/{sid}/guard", response_model=GuardOut)
def guard(sid: uuid.UUID, body: GuardIn, user: CurrentUser, db: DbSession):
    """Penjaga ujian (docs/226): siswa keluar dari halaman ujian, keluar layar penuh, atau mencoba menyalin."""
    out = exam_guard.record(db, user, svc.own(db, user, sid), body)
    db.commit()
    return out


@router.post("/sessions/{sid}/submit", response_model=SessionOut)
def submit(sid: uuid.UUID, user: CurrentUser, db: DbSession):
    s = svc.own(db, user, sid)
    svc.submit(db, user, s)
    db.commit()
    return svc.session_out(db, user, s)


@router.post("/sessions/{sid}/abandon", response_model=SessionOut)
def abandon(sid: uuid.UUID, user: CurrentUser, db: DbSession):
    s = svc.own(db, user, sid)
    svc.abandon(db, s)
    db.commit()
    return svc.session_out(db, user, s)


@router.post("/sessions/{sid}/open-part", response_model=SessionOut)
def open_part(sid: uuid.UUID, body: OpenPartIn, user: CurrentUser, db: DbSession):
    s = svc.own(db, user, sid)
    svc.open_part(db, s, body.key)
    db.commit()
    return svc.session_out(db, user, s)


# ------------------------------------------------------------------ menu Atur ujianmu (docs/130)

@router.post("/setup/plan", response_model=SetupPlan)
def setup_plan(body: SetupIn, user: CurrentUser, db: DbSession):
    """Susunan soal untuk pilihan ini. Tidak memuat isi soal, dan sama persis dengan yang dimulai dengan seed yang sama."""
    out = exam_setup.plan(db, user, body)
    db.commit()     # soal yang baru terbit mendapat nomor paketnya di sini (docs/250)
    return out


@router.post("/setup/packages", response_model=PackagesOut)
def setup_packages(body: SetupIn, user: CurrentUser, db: DbSession):
    out = exam_setup.packages(db, user, body)
    db.commit()
    return out


@router.post("/setup/start", response_model=SetupStarted, status_code=status.HTTP_201_CREATED)
def setup_start(body: SetupIn, user: CurrentUser, db: DbSession):
    out = exam_setup.start(db, user, body)
    db.commit()
    return out


@router.get("/setup/history", response_model=list[SavedSet])
def setup_history(user: CurrentUser, db: DbSession):
    """Riwayat soal otomatis milik akun ini, yang terbaru dulu."""
    return exam_setup.history(db, user)


@router.post("/setup/history/{set_id}/resume", response_model=SetupStarted)
def setup_resume(set_id: uuid.UUID, user: CurrentUser, db: DbSession):
    out = exam_setup.resume(db, user, set_id)
    db.commit()
    return out

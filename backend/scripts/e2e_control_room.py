"""Data uji lokal untuk e2e/control-room.mjs (docs/172): satu akun official, antrean di setiap jalur, dan siswa dengan keadaan berbeda.
Jalankan sesudah scripts.e2e_my_learning, yang mengisi siswa rajin dan soalnya.

    python -m scripts.e2e_control_room        # hapus data uji lama lalu isi ulang

Hanya untuk komputer pengembang: berhenti sendiri di production.
"""
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from sqlalchemy import delete, select

from app.ai.metering import USAGE_ACTION
from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import AuditLog, Enrollment, ExplainerVideo, LessonExplainer, Question, QuizDraft, SiteSetting, StudentAccount, StudyPresence, User, UserSettings
from app.models.enums import EnrollmentStatus, UserRole
from app.models.question_report import QuestionReport

OFFICIAL, PASSWORD, MARK = "rk-official@example.com", "DemoPass123!", "e2e-rk"
STUDENTS = [("rk-lan@example.com", "Nguyen Thi Lan", "MNB-TEST-0003"), ("rk-dimas@example.com", "Dimas Pratama", None), ("rk-rani@example.com", "Rani Amelia", "MNB-TEST-0004")]
SWITCHES = ("landing_background", "exam_stock_shown", "curriculum_access", "curriculum_download", "subtitle_fill", "tip_fill", "official_voice")


def main() -> None:
    if get_settings().environment == "production":
        raise SystemExit("Hanya untuk komputer pengembang.")
    now = datetime.now(UTC)
    with SessionLocal() as db:
        db.execute(delete(User).where(User.email.like("rk-%@example.com")))
        for m in (ExplainerVideo, LessonExplainer):
            db.execute(delete(m).where(m.target_key.like(f"{MARK}%")))
        db.execute(delete(QuizDraft).where(QuizDraft.topic == MARK))
        db.execute(delete(AuditLog).where(AuditLog.entity_id == MARK))
        db.execute(delete(SiteSetting).where(SiteSetting.key.in_(SWITCHES)))
        people = [User(email=OFFICIAL, display_name="Antonio Suseno", role=UserRole.ADMIN, password_hash=hash_password(PASSWORD))]
        people += [User(email=e, display_name=n, password_hash=hash_password(PASSWORD), created_at=now - timedelta(days=12)) for e, n, _ in STUDENTS]
        db.add_all(people)
        db.flush()
        for u in people:
            db.add(UserSettings(user_id=u.id))
        official, lan, _, rani = people
        for u, code, program, level, active in ((lan, STUDENTS[0][2], "jlpt", "N4", [9]), (rani, STUDENTS[2][2], "daily", None, range(10))):
            db.add(StudentAccount(user_id=u.id, full_name=u.display_name, student_id=code, target_level=level or "N5", password_hash=hash_password(PASSWORD)))
            db.add(Enrollment(user_id=u.id, program=program, level=level, status=EnrollmentStatus.ACTIVE, activated_at=now - timedelta(days=12)))
            db.add_all([StudyPresence(user_id=u.id, activity="class", started_at=now - timedelta(days=d, minutes=30), last_at=now - timedelta(days=d, minutes=8)) for d in active])

        def script(status: str, title: str) -> dict:
            return {"target_key": f"{MARK}:{uuid4().hex[:12]}", "title": title, "status": status, "source": {"kind": "grammar"}, "source_hash": MARK}

        film = {"lang": "id", "filename": "uji.mp4", "size_bytes": 1, "mime_type": "video/mp4", "storage_backend": "local"}
        db.add_all([ExplainerVideo(**script(s, t), **film) for s, t in (("draft", "〜ようになる"), ("draft", "〜うちに"), ("review", "〜てしまう"), ("failed", "〜わけだ"), ("approved", "〜かどうか"))])
        db.add_all([LessonExplainer(**script(s, t), mode="quick") for s, t in (("review", "〜ておく"), ("approved", "〜たら"))])
        soal = {"checked": False, "question_id": None}
        quiz = {"exam": "jlpt", "jlpt_level": 4, "category": "grammar", "kinds": ["fill_blank"], "topic": MARK, "source_text": "", "difficulty": 3, "created_by": official.id}
        db.add_all([QuizDraft(title="Grammar N4, minggu 6", status="draft", wanted=5, items=[soal, soal, {**soal, "checked": True}], **quiz),
                    QuizDraft(title="Kuis partikel", status="writing", wanted=10, items=[], **quiz)])
        q = db.scalar(select(Question.id).limit(1))
        db.add(QuestionReport(question_id=q, user_id=lan.id, reason="answer", note="Dua jawaban terasa benar."))
        for purpose, n in (("tutor", 21), ("subtitle", 12), ("dictionary", 9), ("quiz_write", 6)):
            db.add_all([AuditLog(action=USAGE_ACTION, entity_type="ai", entity_id=MARK, meta={"purpose": purpose, "ok": i > 0}) for i in range(n)])
        db.commit()
        print("Siap:", OFFICIAL)


if __name__ == "__main__":
    main()

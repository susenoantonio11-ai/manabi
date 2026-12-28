"""Data uji lokal untuk e2e/my-learning.mjs (docs/136): satu siswa dengan riwayat 7 minggu dan syarat lulus terpenuhi, satu siswa baru.

    python -m scripts.e2e_my_learning        # hapus akun uji lama lalu isi ulang

Hanya untuk komputer pengembang: berhenti sendiri di production.
"""
import random
from datetime import UTC, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import delete, func, select

from app.core.config import get_settings
from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import (
    ClassNote, Enrollment, ExamSession, Kanji, Question, QuestionOption, StudentAccount, StudyCard, StudyPlan, StudyPlanItem,
    StudyPresence, User, UserAnswer, UserSettings,
)
from app.models.enums import (
    AnswerOrigin, Category, CollectionStatus, ContentOrigin, EnrollmentStatus, ExamKind, ExamStatus, PlanItemKind,
    PracticeMode, SourceType, StudyCardKind, VerificationStatus,
)
from app.models.question_bank import QuestionBankRecord, QuestionBankRecordQuestion

FULL, NEW, PASSWORD = "ml-siswa@example.com", "ml-baru@example.com", "DemoPass123!"
TITLE = "E2E My Learning N5"
TZ = ZoneInfo("Asia/Jakarta")
SKILL = {Category.KANJI: .93, Category.VOCABULARY: .85, Category.GRAMMAR: .62, Category.READING: .74, Category.LISTENING: .52}


def _questions(db) -> dict[Category, list[Question]]:
    record = db.scalar(select(QuestionBankRecord).where(QuestionBankRecord.title == TITLE))
    if record is None:
        record = QuestionBankRecord(title=TITLE, kind="collection", collection_key="e2e:my-learning", jlpt_level=5)
        db.add(record)
        db.flush()
        for cat in SKILL:
            for i in range(24):
                q = Question(category=cat, stem_ja=f"駅の前に本屋が（　　）。{i + 1}", difficulty=3, source_type=SourceType.SEED,
                             answer_origin=AnswerOrigin.USER_VERIFIED, verification_status=VerificationStatus.VERIFIED)
                q.options = [QuestionOption(position=n + 1, text_ja=t, is_correct=n == 0) for n, t in enumerate(["あります", "います", "します", "なります"])]
                db.add(q)
                db.flush()
                db.add(QuestionBankRecordQuestion(question_id=q.id, record_id=record.id))
        db.flush()
    out: dict[Category, list[Question]] = {}
    for q in db.scalars(select(Question).join(QuestionBankRecordQuestion).where(QuestionBankRecordQuestion.record_id == record.id)):
        out.setdefault(q.category, []).append(q)
    return out


def _user(db, email: str, name: str, code: str) -> User:
    db.execute(delete(User).where(User.email == email))
    user = User(email=email, password_hash=hash_password(PASSWORD), display_name=name, is_demo=True)
    user.settings = UserSettings(timezone="Asia/Jakarta")
    db.add(user)
    db.flush()
    db.add(StudentAccount(user_id=user.id, student_id=code, full_name=name, target_level="N5", password_hash=user.password_hash))
    return user


def main() -> None:
    if get_settings().environment == "production":
        raise SystemExit("Hanya untuk komputer pengembang.")
    rng = random.Random(7)
    now = datetime.now(TZ)
    today = now.date()
    with SessionLocal() as db:
        bank = _questions(db)
        user = _user(db, FULL, "Budi Santoso", "MNB-TEST-0001")
        new = _user(db, NEW, "Siti Rahma", "MNB-TEST-0002")
        begin = now - timedelta(days=48)
        for owner, program, level, at in ((user, "kanji", "N5", begin), (user, "jlpt", "N5", begin + timedelta(days=9)), (new, "daily", None, now)):
            db.add(Enrollment(user_id=owner.id, program=program, level=level, status=EnrollmentStatus.ACTIVE, activated_at=at))

        plan = StudyPlan(user_id=user.id, title="Rencana belajar", starts_on=begin.date(), weekly_schedule={})
        db.add(plan)
        db.flush()

        def answer(q: Question, at: datetime, session=None, skill: float | None = None):
            right = rng.random() < (SKILL[q.category] if skill is None else skill)
            opt = next(o for o in q.options if o.is_correct) if right else rng.choice([o for o in q.options if not o.is_correct])
            db.add(UserAnswer(user_id=user.id, question_id=q.id, selected_option_id=opt.id, is_correct=right, time_spent_ms=rng.randint(20, 70) * 1000,
                              answered_at=at.astimezone(UTC), mode=session.mode if session else PracticeMode.LEARNING, exam_session_id=session.id if session else None))
            return right

        def sitting(at: datetime, qs: list[Question], mode: PracticeMode, skill: float | None = None):
            s = ExamSession(user_id=user.id, kind=ExamKind.MOCK_FULL if mode == PracticeMode.MOCK else ExamKind.PRACTICE, mode=mode, status=ExamStatus.SUBMITTED,
                            config={"level": 5}, started_at=at, submitted_at=at + timedelta(minutes=len(qs)), total_questions=len(qs))
            db.add(s)
            db.flush()
            s.correct_count = sum([answer(q, at + timedelta(minutes=i + 1), s, skill) for i, q in enumerate(qs)])

        cats = list(SKILL)
        for ago in range(48, -1, -1):
            day = today - timedelta(days=ago)
            busy = day.weekday() != 6
            came = busy and (ago < 3 or rng.random() > .1)
            hour = rng.choice([6, 9, 19, 20])
            at = datetime.combine(day, time(hour, rng.randint(0, 40)), TZ)
            at = min(at, now - timedelta(minutes=110))
            if busy:
                db.add(StudyPlanItem(plan_id=plan.id, scheduled_for=day, kind=PlanItemKind.KANJI, title="Kanji dan pola hari ini", target_count=5,
                                     completed_at=at + timedelta(minutes=30) if came else None))
            if not came:
                continue
            db.add(StudyPresence(user_id=user.id, activity="class", started_at=at, last_at=at + timedelta(minutes=rng.randint(12, 34))))
            if ago % 9 == 4:
                sitting(at + timedelta(minutes=5), [q for c in cats for q in rng.sample(bank[c], 5)], PracticeMode.MOCK)
            else:
                sitting(at + timedelta(minutes=5), rng.sample(bank[cats[ago % 5]], 8) + rng.sample(bank[cats[(ago + 2) % 5]], 3), PracticeMode.LEARNING)
            if ago % 4 == 1:
                page = {"free": f"Catatan pertemuan {48 - ago}"}
                db.add(ClassNote(user_id=user.id, course="kanji", lesson_key=f"kanji-{ago}", title=f"Pertemuan {48 - ago}", href="/kanji/learn", page=page,
                                 finished_at=at + timedelta(minutes=33), saved=page, saved_at=at + timedelta(minutes=33)))
        sitting(now - timedelta(minutes=65), rng.sample(bank[Category.KANJI], 24), PracticeMode.EXAM, .96)
        # Satu catatan tata bahasa dengan coretan yang disimpan, lalu ditulisi lagi tanpa disimpan (docs/184)
        note = {"meaning": "menjadi bisa", "form": "動詞（可能形）＋ ようになる", "example": "漢字が読めるようになりました。", "example_tr": "Sekarang saya bisa membaca kanji.",
                "sentence": "日本語で電話ができるようになりました。", "free": "Kata kerjanya bentuk bisa.", "drawing": [{"t": "ink", "p": [200, 300, 900, 300]}, {"t": "red", "p": [550, 100, 550, 900]}]}
        db.add(ClassNote(user_id=user.id, course="grammar", lesson_key="grammar:contoh", title="〜ようになる", href="/grammar/learn?level=4&view=class&tab=board",
                         page={**note, "free": "Tulisan yang belum disimpan"}, saved=note, saved_at=now))
        db.add(ClassNote(user_id=user.id, course="grammar", lesson_key="grammar:draf", title="〜てみる", href="/grammar/learn?level=4&view=class&tab=board", page={"free": "draf"}))
        for k in db.scalars(select(Kanji).where(Kanji.jlpt_level == 5)):
            db.add(StudyCard(user_id=user.id, kind=StudyCardKind.KANJI, term=k.character, meaning_id=k.meaning_id or "-", origin=ContentOrigin.SOURCE,
                             status=CollectionStatus.LEARNING, kanji_id=k.id))
        db.commit()
        print("Siap:", FULL, NEW, db.scalar(select(func.count()).select_from(UserAnswer).where(UserAnswer.user_id == user.id)), "jawaban")


if __name__ == "__main__":
    main()

"""My Learning (docs/136): rapor bulanan, kemajuan setiap program, dan sertifikat. Semua angka dari catatan belajar siswa."""
import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.models.enums import Category


class Student(BaseModel):
    name: str
    student_id: str | None = None


class SubjectMonth(BaseModel):
    category: Category
    lessons: int = 0
    answered: int = 0
    before: int | None = None  # persen benar bulan sebelumnya, None = belum ada jawaban
    now: int | None = None


class Counter(BaseModel):
    """Jumlah sejak mulai belajar dan bulan ini. `rate` = persen benar bulan ini."""
    total: int = 0
    of: int | None = None
    month: int = 0
    month_of: int | None = None
    rate: int | None = None


class DayMark(BaseModel):
    date: date
    minutes: int
    answered: int


class MissKind(BaseModel):
    kind: str  # forgot | blank | repeat | first
    count: int
    category: Category | None = None
    stem: str | None = None
    mine: str | None = None
    right: str | None = None
    session_id: uuid.UUID | None = None
    mock: bool = False


class Recovered(BaseModel):
    stem: str
    answer: str
    category: Category
    wrong_on: date
    right_on: date


class Simulation(BaseModel):
    date: date
    exam: str  # jlpt | jft
    level: int | None = None
    pct: int


class MonthTotals(BaseModel):
    month: str
    days: int
    tasks_done: int
    tasks: int
    quizzes: int
    simulations: int


class ProgramRow(BaseModel):
    program: str
    level: str | None
    started_on: date
    done: int
    total: int


class Report(BaseModel):
    student: Student
    month: str
    starts_on: date
    ends_on: date
    since: date | None
    target_exam_date: date | None
    target_level: int | None
    subjects: list[SubjectMonth]
    attendance: Counter
    tasks: Counter
    quizzes: Counter
    simulations: Counter
    days: list[DayMark]
    minutes: int
    answered: int
    streak: int
    misses: list[MissKind]
    recovered: list[Recovered]
    recovered_total: int
    results: list[Simulation]
    history: list[MonthTotals]
    programs: list[ProgramRow]


class Requirement(BaseModel):
    """Satu syarat lulus. `value` None = belum bisa dihitung, `reason` menjelaskan sebabnya."""
    key: str  # material | attendance | grades | tasks | exam
    need: int
    value: int | None = None
    done: int = 0
    total: int = 0
    met: bool = False
    reason: str | None = None  # no_material | no_plan | few_answers | no_exam


class SubjectResult(BaseModel):
    category: Category
    lessons: int
    answered: int
    score: int | None


class CertificateContent(BaseModel):
    """Isi sertifikat, disalin saat terbit."""
    name: str
    name_kana: str
    student_id: str | None
    program: str
    level: str | None
    started_on: date
    finished_on: date
    lessons: int
    minutes: int
    days: int
    attended: int
    scheduled: int
    attendance_pct: int
    tasks_done: int
    tasks: int
    quizzes: int
    quiz_pct: int | None
    simulations: int
    exam_pct: int
    exam_questions: int
    exam_on: date
    lowest: int
    subjects: list[SubjectResult]


class CertificateOut(BaseModel):
    number: str
    code: str
    issued_on: date
    birth_date: date | None = None
    qr: str
    content: CertificateContent


class ProgramProgress(BaseModel):
    enrollment_id: uuid.UUID
    program: str
    level: str | None
    status: str
    started_on: date
    expires_on: date | None
    materials: list["MaterialCount"]
    done: int
    total: int
    lessons: int
    subjects: list[SubjectResult]
    requirements: list[Requirement]
    eligible: bool
    certificate: CertificateOut | None = None


class MaterialCount(BaseModel):
    key: str  # kategori soal, atau package = paket Choukai
    done: int
    total: int


class HourStat(BaseModel):
    part: str  # morning | day | evening
    answered: int
    pct: int | None


class DueDay(BaseModel):
    date: date
    count: int


class DueWord(BaseModel):
    term: str
    reading: str
    kind: str


class LastLesson(BaseModel):
    title: str
    href: str
    at: datetime


class Shelf(BaseModel):
    lessons: int
    notes: int
    words: int
    kanji: int
    bookmarks: int


class ShareOut(BaseModel):
    code: str | None = None
    qr: str | None = None


class MyLearning(BaseModel):
    report: Report
    months: list[str]
    programs: list[ProgramProgress]
    hours: list[HourStat]
    due: list[DueDay]
    due_words: list[DueWord]
    due_vocabulary: int  # jadwalnya sudah tiba, sama dengan yang keluar di halaman flashcard
    due_kanji: int
    last_lesson: LastLesson | None
    shelf: Shelf
    share: ShareOut


class ShareIn(BaseModel):
    on: bool


class CertificateIn(BaseModel):
    enrollment_id: uuid.UUID
    name_kana: str = Field(min_length=1, max_length=60)
    birth_date: date | None = None

    @field_validator("name_kana")
    @classmethod
    def _katakana(cls, v: str) -> str:
        v = " ".join(v.replace("\u3000", " ").split())
        if not v or any(not ("ァ" <= c <= "ヺ" or c in "・ー =＝") for c in v):
            raise ValueError("Tulis nama dengan huruf katakana")
        return v


class Visit(BaseModel):
    """Satu kali hadir: jam mulai sampai jam selesai. Jeda lebih dari 30 menit dihitung hadir lagi."""
    start: datetime
    end: datetime
    minutes: int
    activities: list[str]


class AttendanceDay(BaseModel):
    date: date
    status: str  # present | absent (ada jadwal, tidak belajar)
    planned: bool
    minutes: int = 0
    answered: int = 0
    right: int = 0
    lessons: int = 0
    visits: list[Visit] = []


class Attendance(BaseModel):
    student: Student
    timezone: str
    today: date
    since: date | None
    present: int
    planned: int
    attended: int
    minutes: int
    days: list[AttendanceDay]


class PresenceIn(BaseModel):
    activity: Literal["class", "practice", "exam", "listening", "cards"]
    course: Literal["grammar"] | None = Field(default=None, description="Kelas yang sedang dibuka")


class ClassEntry(BaseModel):
    enrolled: bool = Field(description="Siswa dengan program aktif yang memuat pelajaran ini")
    started: bool = Field(description="Pernah membuka kelasnya")


class PublicReport(BaseModel):
    report: Report
    months: list[str]
    qr: str


ProgramProgress.model_rebuild()

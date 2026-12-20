"""JLPT Hub (/course/jlpt): ringkasan lapisan atas modul yang sudah ada. Semua angka dihitung dari data nyata."""
import uuid
from datetime import date, datetime

from pydantic import BaseModel, Field, HttpUrl, field_validator


class ExamSessionOut(BaseModel):
    id: uuid.UUID
    exam_date: date
    label: str
    levels: list[int]
    source_url: str | None
    note: str | None


class ExamSessionIn(BaseModel):
    exam_date: date
    label: str = Field(min_length=3, max_length=120)
    levels: list[int] = Field(min_length=1, max_length=5)
    # Wajib: tanggal hanya boleh dimasukkan setelah dicek dari pengumuman resmi
    source_url: HttpUrl
    note: str | None = Field(default=None, max_length=300)

    @field_validator("levels")
    @classmethod
    def _levels(cls, v: list[int]) -> list[int]:
        if any(lv < 1 or lv > 5 for lv in v):
            raise ValueError("Level harus 1-5 (N1-N5)")
        return sorted(set(v))


class Countdown(BaseModel):
    """status: upcoming | today | past | unconfirmed. source: user (tanggal pilihan learner) | session (jadwal admin)."""
    status: str
    exam_date: date | None = None
    days_left: int | None = None
    label: str | None = None
    source: str | None = None
    source_url: str | None = None
    milestone: int | None = Field(default=None, description="30/14/7/3/1 bila hari ini berada di jendela pengingat itu")
    next_session: ExamSessionOut | None = None


class LevelCard(BaseModel):
    level: int
    materials: int          # materi Learning Materials yang terbit (Question Bank -> Learning Materials)
    questions: int          # soal siap belajar dari materi tersebut
    vocab_total: int
    vocab_mastered: int
    kanji_total: int
    kanji_mastered: int
    grammar_total: int
    grammar_mastered: int
    choukai_materials: int
    progress_pct: float | None  # dikuasai / total (kosakata + kanji + grammar); None bila level belum punya item


class ModuleStat(BaseModel):
    key: str        # vocabulary | kanji | grammar | reading | choukai | mock
    total: int      # jumlah item/materi pada level ini
    done: int | None = None  # dikuasai / sesi selesai; None = modul tidak melacak progres per item


class Competency(BaseModel):
    key: str        # moji_goi | grammar | reading | listening
    answered: int
    correct: int
    accuracy_pct: float | None


class Readiness(BaseModel):
    pct: float | None
    answered: int
    min_answers: int
    status: str     # ok | insufficient_data


class HistoryItem(BaseModel):
    id: uuid.UUID
    kind: str       # practice | mock | choukai
    title: str
    level: int | None
    status: str
    started_at: datetime
    submitted_at: datetime | None
    total: int
    answered: int
    correct: int | None
    score_pct: float | None
    duration_s: int | None
    href: str


class Recommendation(BaseModel):
    status: str     # ok | on_track | insufficient_data | no_content
    weakest: list[str] = Field(default_factory=list)   # kunci kompetensi terlemah (bukti dari jawaban)
    untouched: list[str] = Field(default_factory=list)  # kompetensi yang punya konten tapi belum pernah dikerjakan


class JlptOverview(BaseModel):
    level: int
    target_level: int | None
    target_source: str | None   # settings | student | plan
    target_exam_date: date | None
    timezone: str
    today: date
    countdown: Countdown
    levels: list[LevelCard]
    modules: list[ModuleStat]
    competency: list[Competency]
    readiness: Readiness
    last_activity: HistoryItem | None
    history: list[HistoryItem]
    recommendation: Recommendation
    sessions: list[ExamSessionOut]
    has_plan: bool

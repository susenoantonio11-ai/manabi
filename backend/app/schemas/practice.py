import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.models.enums import AnswerOrigin, Category

PracticeModeIn = Literal["learning", "exam", "review", "random", "bookmark"]
MockFormat = Literal["mini", "half", "full"]


class SessionFilters(BaseModel):
    categories: list[Category] = Field(default_factory=list, max_length=5)
    grammar_id: uuid.UUID | None = None
    difficulty: list[int] = Field(default_factory=list, max_length=5)
    tag: str | None = Field(default=None, max_length=48)
    source_document_id: uuid.UUID | None = None
    # Soal yang kuncinya masih saran AI (belum diverifikasi) hanya ikut bila diminta
    include_unverified_keys: bool = False
    # Level JLPT dari materi, koleksi, atau folder soalnya (practice_service.question_level). Soal tanpa level tidak ikut.
    level: int | None = Field(default=None, ge=1, le=5)
    # Kuis ulang dari lembar jawaban: hanya soal ini (tetap dibatasi oleh hak akses dan kunci jawaban)
    question_ids: list[uuid.UUID] = Field(default_factory=list, max_length=100)


class PracticeCreate(BaseModel):
    mode: PracticeModeIn = "learning"
    count: int = Field(default=10, ge=1, le=100)
    time_limit_minutes: int | None = Field(default=None, ge=1, le=240)
    filters: SessionFilters = Field(default_factory=SessionFilters)
    # Pemilihan soal adaptif dari riwayat jawaban (bukan acak). Berbasis aturan, tidak memanggil LLM.
    recommend: bool = False


class PracticeCountOut(BaseModel):
    matching: int


class MockCreate(BaseModel):
    level: int = Field(default=1, ge=1, le=5)
    source: Literal["bank", "auto", "document"] = "bank"
    categories: list[Category] = Field(
        default_factory=lambda: [Category.KANJI, Category.VOCABULARY, Category.GRAMMAR, Category.READING,
                                 Category.LISTENING], min_length=1, max_length=5)
    folder_ids: list[uuid.UUID] = Field(default_factory=list, max_length=50)
    source_document_id: uuid.UUID | None = None
    audio_folder_id: uuid.UUID | None = None  # batasi soal 聴解 ke audio dari folder Media Library ini
    scale: MockFormat = "full"
    time_mode: Literal["official", "custom"] = "official"
    custom_minutes: int | None = Field(default=None, ge=5, le=300)
    include_unverified_keys: bool = False
    include_unleveled: bool = False  # soal di folder tanpa level ikut (bisa tercampur level)
    ai_analysis: bool = True
    audio_replay: Literal["once", "free"] = "once"  # 聴解 diputar sekali seperti ujian, atau bebas diulang


class MockScope(BaseModel):
    level: int = Field(default=1, ge=1, le=5)
    source: Literal["bank", "auto", "document"] = "bank"
    folder_ids: list[uuid.UUID] = Field(default_factory=list, max_length=50)
    source_document_id: uuid.UUID | None = None
    audio_folder_id: uuid.UUID | None = None
    include_unverified_keys: bool = False
    include_unleveled: bool = False


class MockFolderOut(BaseModel):
    id: uuid.UUID
    name: str
    jlpt_level: int | None
    questions: int


class MockDocumentOut(BaseModel):
    id: uuid.UUID
    filename: str
    folder_name: str | None
    questions: int


class MockAvailabilityOut(BaseModel):
    level: int
    blueprint: dict
    by_category: dict[str, int]
    total: int
    listening_without_audio: int
    unleveled: int  # soal berkunci di folder tanpa level (tidak ikut kecuali include_unleveled)
    folders: list[MockFolderOut]
    documents: list[MockDocumentOut]
    audio_folders: list[MockFolderOut]  # folder Media Library yang berisi audio, questions = jumlah audio


class MockBlueprintsOut(BaseModel):
    version: str
    levels: list[dict]


class ParticipantsOut(BaseModel):
    """Peserta simulasi. Setiap siswa punya sesi sendiri, jadi siswa lain hanya dihitung, tanpa nama atau jawaban."""
    display_name: str
    others_active: int


class QuestionReportIn(BaseModel):
    question_id: uuid.UUID
    reason: Literal["text", "answer", "audio", "furigana", "other"]
    note: str | None = Field(default=None, max_length=1000)


class QuestionReportOut(BaseModel):
    id: uuid.UUID
    question_id: uuid.UUID
    code: str
    stem_ja: str
    reason: str
    note: str | None
    created_at: datetime


class TickIn(BaseModel):
    resume: bool = False


class TimerSectionOut(BaseModel):
    key: str
    title: str
    categories: list[str]
    limit_s: int
    used_s: float
    remaining_s: int
    status: Literal["pending", "active", "done"]


class TimerOut(BaseModel):
    status: str
    current: int
    remaining_seconds: int | None
    sections: list[TimerSectionOut]


class OptionPublic(BaseModel):
    id: uuid.UUID
    position: int
    text_ja: str


class ItemAnswer(BaseModel):
    selected_option_id: uuid.UUID | None
    is_correct: bool | None = None
    correct_option_id: uuid.UUID | None = None
    time_spent_ms: int | None = None  # setelah sesi selesai, untuk waktu per bagian


class SessionItem(BaseModel):
    position: int
    question_id: uuid.UUID
    code: str
    section: str | None
    marked: bool
    category: Category
    question_type: str | None
    prompt_ja: str | None
    passage_ja: str | None
    passage_id: uuid.UUID | None = None  # bacaan bersama, untuk pembahasan bacaannya
    stem_ja: str
    target_text: str | None
    options: list[OptionPublic]
    furigana: dict | None
    answer: ItemAnswer | None
    revealed: bool
    answer_origin: AnswerOrigin | None = None
    explanation: str | None = None
    translation_id: str | None = None
    audio_asset_id: uuid.UUID | None = None
    audio_start_ms: int | None = None   # klip di audio master; NULL = seluruh file
    audio_end_ms: int | None = None
    image_asset_id: uuid.UUID | None = None
    transcript_ja: str | None = None  # skrip audio, hanya setelah jawaban dibuka
    # Sumber materi soal (Learning Material atau koleksi Question Bank), untuk Roadmap Kelas per sumber
    source_id: uuid.UUID | None = None
    source_title: str | None = None
    # Salah di sesi ini, lalu dijawab benar di sesi lain sesudahnya (docs/120)
    recovered: bool = False
    # Pola grammar soal ini, untuk mengelompokkan jawaban salah per pelajaran (docs/125). Hanya setelah jawaban dibuka
    grammar_id: uuid.UUID | None = None
    grammar_ja: str | None = None
    grammar_meaning: dict[str, str] | None = None  # arti pola per bahasa (id, en), dari Grammar Library
    # Alasan singkat dari penjelasan yang tersimpan (docs/125), hanya setelah jawaban dibuka. Kosong = belum ditulis
    why_key: str | None = None      # catatan pilihan yang benar
    why_mine: str | None = None     # catatan pilihan siswa yang salah
    why_points: list[str] = []      # poin kunci soal
    why_options: dict[uuid.UUID, str] = {}  # catatan setiap pilihan (docs/127)


class SessionBrief(BaseModel):
    id: uuid.UUID
    kind: str
    mode: str
    status: str
    started_at: datetime
    submitted_at: datetime | None
    time_limit_seconds: int | None
    total_questions: int
    answered: int
    correct_count: int | None
    title: str
    estimated_result: dict | None
    # Dari config sesi (mock exam): level JLPT dan sumber soal (bank/auto/document)
    level: int | None = None
    source: str | None = None


class ClassHistoryItem(BaseModel):
    """Satu sesi latihan yang sudah dikerjakan, untuk Riwayat Belajar di dashboard kelas."""
    id: uuid.UUID
    title: str
    status: str
    last_at: datetime
    answered: int
    total: int
    minutes: int | None        # waktu aktif: jeda antar jawaban, tiap jeda dihitung paling lama 5 menit
    score_pct: int | None      # hanya sesi yang selesai


class ClassHistoryOut(BaseModel):
    items: list[ClassHistoryItem]
    average_pct: int | None    # rata-rata sesi yang selesai, None = belum ada


class SessionOut(SessionBrief):
    instant_feedback: bool
    remaining_seconds: int | None
    config: dict
    items: list[SessionItem]
    breakdown: list[dict] | None = None
    timer: TimerOut | None = None
    analysis: dict | None = None  # Analisis Hasil Ujian (JLPT dan JFT), None = belum dibuat


class AnalysisIn(BaseModel):
    lang: Literal["id", "en", "ja"] = "id"  # bahasa situs siswa


class AnswerIn(BaseModel):
    question_id: uuid.UUID
    option_id: uuid.UUID | None
    time_spent_ms: int | None = Field(default=None, ge=0, le=3_600_000)


class StudyQuestionIn(BaseModel):
    question_id: uuid.UUID


class StudyHintIn(StudyQuestionIn):
    step: int = Field(default=1, ge=1, le=3)


class StudyHint(BaseModel):
    kind: Literal["look", "point", "strike"]
    text: str | None
    option_id: uuid.UUID | None


class StudyHintsOut(BaseModel):
    hints: list[StudyHint]
    total: int


class StudyScriptOut(BaseModel):
    text: str | None


class StudyRetryIn(StudyQuestionIn):
    option_id: uuid.UUID
    helped: bool = False


class MarkIn(BaseModel):
    question_id: uuid.UUID
    marked: bool


class AvailabilityOut(BaseModel):
    total: int
    by_category: dict[str, int]
    due: int
    wrong: int
    bookmarked: int
    unverified_keys: int
    by_level: dict[str, int] = Field(default_factory=dict)  # "1".."5" dari level folder
    unleveled: int = 0  # soal di folder tanpa level atau tanpa folder
    # Penjelas bila Listening kosong: soal ber-audio tanpa kunci, dan materi Choukai yang belum dipublish
    listening_without_key: int = 0
    choukai_unpublished: int = 0


class OpenPartIn(BaseModel):
    key: str = Field(max_length=40)

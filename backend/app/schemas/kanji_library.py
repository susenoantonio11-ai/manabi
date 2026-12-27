"""Skema API Kanji Library per level JLPT."""
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.models.enums import ContentOrigin

KanjiStatus = Literal["not_started", "learning", "mastered", "review"]
Grade = Literal["again", "hard", "good", "easy"]
# 0 = di luar daftar Waller (tanpa level)
LevelKey = Literal[0, 1, 2, 3, 4, 5]


class LevelStat(BaseModel):
    level: int  # 1-5, 0 = di luar daftar
    total: int
    studied: int  # learning + review + mastered
    not_studied: int
    learning: int
    review: int
    mastered: int
    bookmarked: int
    progress_pct: float  # dikuasai / total


class KanjiOverview(BaseModel):
    levels: list[LevelStat]
    total: int  # kanji berlevel (2.211)
    outside_total: int
    studied: int
    mastered: int
    review: int
    bookmarked: int
    progress_pct: float
    level_note: str
    attribution: str


class KanjiCard(BaseModel):
    character: str
    level: int | None
    meaning_id: str | None
    meaning_id_origin: ContentOrigin | None
    meanings_en: list[str]
    onyomi: list[str]
    kunyomi: list[str]
    stroke_count: int | None
    frequency: int | None
    category: str | None
    grade: int | None
    status: KanjiStatus
    bookmarked: bool
    validation_status: str


class KanjiCardList(BaseModel):
    items: list[KanjiCard]
    total: int
    page: int
    page_size: int


class ReadingOut(BaseModel):
    reading: str
    plain: str
    romaji: str


class ExampleOut(BaseModel):
    ja: str
    reading: str | None
    romaji: str | None
    en: str | None
    id: str | None
    id_origin: ContentOrigin | None
    vocab_level: int | None
    source: str  # jmdict | tatoeba
    source_ref: str | None


class LevelSourceOut(BaseModel):
    source: str
    scheme: str
    level: int
    note: str | None


class SourceOut(BaseModel):
    code: str
    name: str
    url: str
    license: str
    version: str | None


class StrokeOut(BaseModel):
    stroke_count: int
    matches_reference: bool
    asset_path: str
    has_video: bool


class SrsOut(BaseModel):
    due_at: datetime | None
    interval_days: int
    repetitions: int
    correct_count: int
    incorrect_count: int
    next_days: int  # jarak hari bila kartu ini sekarang dijawab "ingat"


class KanjiDetailOut(KanjiCard):
    radical_number: int | None
    radical: str | None
    radical_name: str | None
    old_jlpt_level: int | None
    on: list[ReadingOut]
    kun: list[ReadingOut]
    words: list[ExampleOut]
    sentences: list[ExampleOut]
    stroke: StrokeOut | None
    level_sources: list[LevelSourceOut]
    sources: list[SourceOut]
    issues: list[str]
    notes: list[str]
    card_id: str | None
    srs: SrsOut | None
    level_note: str


class StatusIn(BaseModel):
    status: KanjiStatus


class BookmarkIn(BaseModel):
    bookmarked: bool


class ReviewIn(BaseModel):
    grade: Grade
    mode: Literal["flashcard", "meaning", "reading", "writing"] = "flashcard"


class ReviewOut(BaseModel):
    status: KanjiStatus
    due_at: datetime | None
    interval_days: int
    auto_mastered: bool


class TranslateOut(BaseModel):
    filled: int
    remaining: int
    llm_model: str | None


class QuizQuestion(BaseModel):
    character: str
    mode: Literal["meaning", "reading"]
    prompt: str
    options: list[str] = Field(min_length=2)
    answer_index: int
    hint: str | None = None


class QuizOut(BaseModel):
    questions: list[QuizQuestion]
    pool: int  # jumlah kanji yang memenuhi filter
    lang: str = "en"  # bahasa arti di seluruh kuis ini


class StudyListOut(BaseModel):
    items: list[KanjiDetailOut]
    total_due: int


class PackKanji(BaseModel):
    character: str
    status: KanjiStatus
    remembered: bool  # pernah dijawab ingat atau benar, tidak hilang kalau nanti lupa
    bookmarked: bool


class PackOut(BaseModel):
    name: str  # KJ-N1-01 = daftar level, KJ-N1-Materi.01 = dari materi dan favorit siswa
    material: bool
    kanji: list[PackKanji]


# ------------------------------------------------------------------ modul 50 kanji dan asal-usul kanji

class OriginPart(BaseModel):
    character: str
    text: str
    section: str  # bagian Wiktionary asal teks: Japanese | Chinese | Translingual
    revision_id: int
    url: str


class KanjiOriginOut(BaseModel):
    """Asal-usul bentuk kanji dari bagian "Glyph origin" Wiktionary, teks asli tanpa diubah isinya."""
    main: OriginPart | None  # teks di halaman kanji ini
    variant: OriginPart | None  # bentuk lama/varian (mis. 學 untuk 学) bila halaman ini merujuk ke sana
    references: list[str]
    license: str
    source_name: str
    changes: str
    retrieved_on: str


class OriginTranslateOut(BaseModel):
    main: str | None
    variant: str | None
    lang: str
    ai: bool = True


class ModuleSummary(BaseModel):
    number: int
    levels: list[int]  # level yang tercakup, mis. [5, 4]
    size: int
    preview: list[str]  # 10 kanji pertama
    chars: str  # semua kanji modul berurutan (untuk mencari modul sebuah kanji)
    mastered: int
    learning: int
    review: int


class ModuleList(BaseModel):
    module_size: int
    total: int
    modules: list[ModuleSummary]
    order_note: str


class ModuleDetail(ModuleSummary):
    items: list[KanjiCard]
    with_origin: list[str]  # kanji di modul ini yang punya data asal-usul

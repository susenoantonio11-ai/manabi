"""Kuis berbantuan AI di Tambah Materi (docs/131), khusus admin."""
import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from app.ai.quiz import kinds_for
from app.models.enums import Category

Exam = Literal["jlpt", "jft"]
MAX_ITEMS = 40
MAX_BOOK_ITEMS = 150     # satu minggu buku kurikulum (docs/144)


class QuizIn(BaseModel):
    title: str = Field(default="", max_length=120)
    exam: Exam
    jlpt_level: int = Field(ge=1, le=5)
    category: Category
    kinds: list[str] = Field(min_length=1, max_length=8)
    topic: str = Field(default="", max_length=200)
    source_text: str = Field(default="", max_length=12000)
    source_material_id: uuid.UUID | None = None
    difficulty: int = Field(default=3, ge=1, le=5)
    count: int = Field(default=10, ge=0, le=MAX_ITEMS, description="0 = ditulis guru sendiri tanpa AI")
    note: str = Field(default="", max_length=500)

    @model_validator(mode="after")
    def _kinds(self):
        allowed = kinds_for(self.exam, self.category.value)
        self.kinds = list(dict.fromkeys(self.kinds))
        if any(k not in allowed for k in self.kinds):
            raise ValueError("Jenis soal tidak cocok dengan kelas yang dipilih")
        return self


class QuizPatch(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    jlpt_level: int = Field(ge=1, le=5)


class ItemIn(BaseModel):
    """Isi yang diubah guru. Pilihan boleh kosong selama belum diterbitkan."""
    kind: str = Field(max_length=32)
    passage_ja: str = Field(default="", max_length=8000)
    stem_ja: str = Field(default="", max_length=2000)
    target_text: str = Field(default="", max_length=64)
    options: list[str] = Field(min_length=2, max_length=6)
    answer: int = Field(ge=1, le=6)
    translation_id: str = Field(default="", max_length=4000)
    explanation_id: str = Field(default="", max_length=4000)
    option_notes: list[str] = Field(default_factory=list, max_length=6)
    key_point: str = Field(default="", max_length=600)

    @field_validator("options", "option_notes")
    @classmethod
    def _short(cls, v: list[str]) -> list[str]:
        if any(len(x) > 500 for x in v):
            raise ValueError("Satu pilihan paling panjang 500 huruf")
        return [x.strip() for x in v]


class MoreIn(BaseModel):
    count: int = Field(ge=1, le=MAX_ITEMS)
    note: str = Field(default="", max_length=500)


class RewriteIn(BaseModel):
    note: str = Field(default="", max_length=500)


class CheckIn(BaseModel):
    ids: list[str] = Field(min_length=1, max_length=MAX_BOOK_ITEMS)
    checked: bool


class Issue(BaseModel):
    level: Literal["error", "warn"]
    code: str


class KeyCheck(BaseModel):
    """Hasil AI mengerjakan soalnya lagi tanpa melihat kunci. none = belum diperiksa atau soalnya berubah."""
    state: Literal["none", "match", "differ"] = "none"
    answer: int | None = None
    others: list[int] = Field(default_factory=list)
    problem: str = ""


class AudioOut(BaseModel):
    asset_id: uuid.UUID
    seconds: float


class ItemOut(BaseModel):
    id: str
    kind: str
    prompt_ja: str
    passage_ja: str
    stem_ja: str
    target_text: str
    options: list[str]
    answer: int
    translation_id: str
    explanation_id: str
    option_notes: list[str]
    key_point: str
    by_ai: bool
    edited: bool
    checked: bool
    key_check: KeyCheck
    full_ja: str | None = Field(default=None, description="Kalimat utuh soal menyusun kalimat")
    audio: AudioOut | None = None
    issues: list[Issue]
    question_id: uuid.UUID | None = None


class QuizSummary(BaseModel):
    id: uuid.UUID
    title: str
    exam: Exam
    jlpt_level: int
    category: Category
    status: Literal["writing", "draft", "failed", "published", "withdrawn"]
    total: int
    checked: int
    published: int
    created_at: datetime
    updated_at: datetime


class QuizOut(QuizSummary):
    kinds: list[str]
    topic: str
    has_source: bool
    source_title: str | None
    difficulty: int
    wanted: int
    voicing: bool
    error: str | None
    model: str | None
    record_id: uuid.UUID | None
    published_at: datetime | None
    items: list[ItemOut]


class ShelfCell(BaseModel):
    exam: Exam
    level: int | None
    category: Category
    questions: int


class QuizSetup(BaseModel):
    ai: bool
    voice: bool
    kinds: dict[Exam, dict[Category, list[str]]]

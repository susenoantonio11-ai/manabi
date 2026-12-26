"""Penjelasan jawaban yang belum ada, ditulis AI atau guru lalu disetujui admin (docs/134)."""
import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.models.enums import Category
from app.schemas.quiz import Exam, KeyCheck

MAX_WRITE = 100


class WriteIn(BaseModel):
    exam: Exam | None = None
    level: int | None = Field(default=None, ge=1, le=5)
    category: Category | None = None
    count: int = Field(ge=1, le=MAX_WRITE)
    ai: bool = Field(default=True, description="false = draf kosong yang diisi guru sendiri")


class DraftIn(BaseModel):
    explanation_id: str = Field(default="", max_length=4000)
    translation_id: str = Field(default="", max_length=4000)
    option_notes: list[str] = Field(default_factory=list, max_length=6)
    key_point: str = Field(default="", max_length=600)

    @field_validator("option_notes")
    @classmethod
    def _short(cls, v: list[str]) -> list[str]:
        if any(len(x) > 500 for x in v):
            raise ValueError("Satu catatan paling panjang 500 huruf")
        return v


class RewriteIn(BaseModel):
    note: str = Field(default="", max_length=500)


class ApproveIn(BaseModel):
    ids: list[uuid.UUID] = Field(min_length=1, max_length=200)


class WhyCell(BaseModel):
    exam: Exam
    level: int | None
    category: Category
    total: int
    missing: int = Field(description="Belum punya penjelasan yang berlaku")
    todo: int = Field(description="Bisa ditulis AI sekarang")
    open: int = Field(description="Belum punya draf, termasuk yang hanya bisa ditulis guru")
    no_script: int
    no_passage: int


class WhyOverview(BaseModel):
    ai: bool
    cells: list[WhyCell]
    working: int
    ready: int
    failed: int
    error: str | None


class DraftOut(BaseModel):
    question_id: uuid.UUID
    code: str
    exam: Exam
    level: int | None
    category: Category
    question_type: str | None
    prompt_ja: str
    passage_ja: str
    stem_ja: str
    target_text: str
    options: list[str]
    answer: int
    image_asset_id: uuid.UUID | None
    audio_asset_id: uuid.UUID | None
    audio_start_ms: int | None
    audio_end_ms: int | None
    explanation_id: str
    translation_id: str
    option_notes: list[str]
    key_point: str
    has_translation: bool = Field(description="Terjemahannya sudah ada, jadi tidak ditulis lagi")
    by_ai: bool
    edited: bool
    changed: bool = Field(description="Soal atau kuncinya berubah setelah draf ditulis")
    wrong: int = Field(description="Berapa kali siswa salah di soal ini")
    key_check: KeyCheck
    updated_at: datetime


class DraftPage(BaseModel):
    total: int
    good: list[uuid.UUID] = Field(description="Semua draf yang kuncinya cocok dan bisa disetujui sekaligus")
    items: list[DraftOut]


class Skipped(BaseModel):
    question_id: uuid.UUID
    code: Literal["gone", "changed", "empty", "has_explanation"]


class ApproveOut(BaseModel):
    approved: int
    skipped: list[Skipped]

"""Latihan per materi di Smart Classroom (docs/128)."""
import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator

MaterialKind = Literal["grammar", "kanji", "vocabulary", "reading", "listening"]
MaterialSource = Literal["all", "new", "wrong"]
Key = Annotated[str, Field(min_length=1, max_length=64)]
MAX_QUESTIONS = 100


class MaterialScope(BaseModel):
    """Satu materi. grammar = grammar_id, kanji dan vocabulary = keys, reading dan listening = lines + keys (kata kunci),
    paket listening = question_ids (soal paketnya sendiri, jadi exam tidak dipakai)."""
    kind: MaterialKind
    exam: Literal["jlpt", "jft"] = "jlpt"
    material: str = Field(min_length=3, max_length=120, description="Kunci materi, diawali jenisnya: grammar:<id>, kanji:m3-2")
    grammar_id: uuid.UUID | None = None
    keys: list[Key] = Field(default_factory=list, max_length=40)
    lines: list[Annotated[str, Field(max_length=400)]] = Field(default_factory=list, max_length=60)
    question_ids: list[uuid.UUID] = Field(default_factory=list, max_length=200)

    @model_validator(mode="after")
    def _complete(self):
        if not self.material.startswith(f"{self.kind}:"):
            raise ValueError("Kunci materi harus diawali jenisnya")
        if self.kind == "grammar" and self.grammar_id is None:
            raise ValueError("Pola belum dipilih")
        return self


class MaterialStart(MaterialScope):
    title: str = Field(min_length=1, max_length=160)
    level: int = Field(ge=1, le=5)
    count: int = Field(default=10, ge=1, le=MAX_QUESTIONS)
    mix: dict[str, Annotated[int, Field(ge=0, le=MAX_QUESTIONS)]] = Field(default_factory=dict, max_length=8)
    source: MaterialSource = "all"
    feedback: Literal["each", "end"] = "each"
    redo: list[uuid.UUID] = Field(default_factory=list, max_length=MAX_QUESTIONS)

    @model_validator(mode="after")
    def _limited(self):
        if sum(self.mix.values()) > MAX_QUESTIONS:
            raise ValueError(f"Paling banyak {MAX_QUESTIONS} soal")
        return self


class MaterialForm(BaseModel):
    key: str
    all: int
    new: int
    wrong: int


class MaterialSample(BaseModel):
    before: str
    hit: str
    after: str


class MaterialOrigin(BaseModel):
    key: Literal["answer", "option", "text"]
    count: int
    sample: MaterialSample | None = None


class MaterialOpen(BaseModel):
    session_id: uuid.UUID
    answered: int
    total: int


class MaterialOverview(BaseModel):
    forms: list[MaterialForm]
    origins: list[MaterialOrigin]
    open: MaterialOpen | None = None


class MaterialScore(BaseModel):
    material: str
    correct: int
    total: int
    at: datetime


class ClozeItem(BaseModel):
    before: str
    after: str
    options: list[str]
    answer: int
    pattern: str
    own: bool
    meaning_id: str | None
    meaning_en: str | None
    note_id: str | None


class ClozeOut(BaseModel):
    items: list[ClozeItem]

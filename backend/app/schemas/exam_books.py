import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class BookCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    filename: str = Field(min_length=1, max_length=255)
    keys: list[str] = Field(min_length=1, max_length=100)   # potongan berkas yang sudah diunggah, berurutan
    rights_confirmed: bool


class ReadIn(BaseModel):
    until: int = Field(ge=0, le=1000)     # baca sampai bagian ini. 0 = berhenti setelah bagian yang sedang dibaca
    use_ai: bool = False
    ai_consent: bool = False


class PublishIn(BaseModel):
    published: bool


class AudioIn(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    keys: list[str] = Field(min_length=1, max_length=100)


class PartOut(BaseModel):
    document_id: uuid.UUID
    material_id: uuid.UUID | None
    part_no: int
    page_from: int
    page_to: int
    status: str                # waiting | reading | review | done | failed
    progress_pct: int = 0
    candidates: int = 0
    approved: int = 0
    pending: int = 0
    error_message: str | None = None


class BookAudio(BaseModel):
    id: uuid.UUID
    title: str
    duration_seconds: float | None


class BookOut(BaseModel):
    id: uuid.UUID
    title: str
    kind: str
    original_filename: str
    size_bytes: int
    page_count: int | None
    status: str
    error_message: str | None
    use_ai: bool
    read_until: int
    published_at: datetime | None
    created_at: datetime
    parts: list[PartOut]
    audio: list[BookAudio]
    by_section: dict[str, int]       # soal yang siap dipakai simulasi bila ditayangkan
    needs_key: int                   # sudah disetujui tetapi belum punya kunci yang dipastikan
    needs_audio: int                 # soal menyimak yang belum punya audio


class BooksOut(BaseModel):
    ready: bool                      # server punya kunci enkripsi
    max_mb: int
    max_pages: int
    chunk_mb: int
    ai_available: bool
    items: list[BookOut]


class BookQuestionOption(BaseModel):
    position: int
    text_ja: str
    image_asset_id: uuid.UUID | None
    is_correct: bool


class BookQuestionOut(BaseModel):
    id: uuid.UUID
    number: str | None
    section: str
    question_type: str | None
    prompt_ja: str | None
    prompt_i18n: dict[str, str] | None
    passage_ja: str | None
    stem_ja: str
    audio_asset_id: uuid.UUID | None
    image_asset_id: uuid.UUID | None
    source_page: int | None
    explanation: str | None
    options: list[BookQuestionOption]


class BookQuestionsOut(BaseModel):
    items: list[BookQuestionOut]
    total: int


class ChunkOut(BaseModel):
    key: str

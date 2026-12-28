import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.ai.explainer import SceneKind
from app.schemas.grammar import GrammarCreateIn, GrammarItem

Mode = Literal["quick", "steps", "deep"]
MAX_SCENES = 40
KEY_RE = r"^(grammar|question|choukai|kanji|vocab|passage|topic|lesson|article):[^\s]{1,140}$"


class TextIn(BaseModel):
    id: str = Field(default="", max_length=1500)
    ja: str = Field(default="", max_length=1500)
    en: str = Field(default="", max_length=1500)


class SceneIn(BaseModel):
    kind: SceneKind
    ref: int | None = Field(default=None, ge=1, le=50)
    focus_option: int | None = Field(default=None, ge=1, le=10)
    order: list[int] = Field(default_factory=list, max_length=10)
    points: list[TextIn] = Field(default_factory=list, max_length=6)
    say: TextIn


class MaterialExample(BaseModel):
    ja: str = Field(min_length=1, max_length=400)
    id: str = Field(default="", max_length=600)
    en: str = Field(default="", max_length=600)


class MaterialQuestion(BaseModel):
    stem: str = Field(min_length=1, max_length=1000)
    options: list[str] = Field(min_length=2, max_length=6)
    answer: int = Field(ge=1, le=6)


class MaterialIn(BaseModel):
    """Isi pelajaran yang kurikulumnya ada di kode frontend (Introduce to Japanese, JFT) atau berita Dokkai."""
    title: str = Field(min_length=1, max_length=160)
    level: str | None = Field(default=None, max_length=24)
    text: str = Field(default="", max_length=6000)
    meaning: TextIn | None = None
    formation: str | None = Field(default=None, max_length=1000)
    examples: list[MaterialExample] = Field(default_factory=list, max_length=20)
    questions: list[MaterialQuestion] = Field(default_factory=list, max_length=5)


class TargetIn(BaseModel):
    key: str = Field(pattern=KEY_RE)
    material: MaterialIn | None = None


class GenerateIn(TargetIn):
    modes: list[Mode] = Field(min_length=1, max_length=3)
    minutes: Literal[3, 5, 10] = 3  # target lama mode Mendalam
    request: str = Field(default="", max_length=1200, description="Perintah guru untuk AI, mis. fokus atau situasi")

    @field_validator("modes")
    @classmethod
    def _unique(cls, v: list[str]) -> list[str]:
        return list(dict.fromkeys(v))


class PatternSuggestIn(BaseModel):
    """Pola kalimat yang belum ada di Grammar Library. AI hanya mengisi draf, admin memeriksa sebelum menyimpan."""
    pattern: str = Field(min_length=1, max_length=64)
    jlpt_level: int = Field(ge=1, le=5)
    request: str = Field(default="", max_length=1200)


class PatternIn(GrammarCreateIn):
    program: Literal["jlpt", "jft"]
    from_video: bool = False  # materi ada di video HeyGen, jadi arti dan contoh boleh kosong


class PatternOut(BaseModel):
    key: str
    item: GrammarItem
    created: bool


class JftShareIn(BaseModel):
    """Pola yang ditambahkan ke (on) atau dilepas dari (off) kelas Grammar JFT."""
    on: list[uuid.UUID] = Field(default_factory=list, max_length=300)
    off: list[uuid.UUID] = Field(default_factory=list, max_length=300)


class JftShareOut(BaseModel):
    changed: list[uuid.UUID]


class PatternChoice(BaseModel):
    """Satu pilihan di daftar pola Add Material. item kosong = baru nama polanya, materinya belum dibuat."""
    pattern: str
    row: str
    item: GrammarItem | None = None
    in_class: bool = Field(default=False, description="Ada di roadmap Grammar Smart Classroom level ini. Yang lain hanya nama dari katalog.")


MaterialKind = Literal["kanji", "vocabulary", "reading", "listening", "kana", "conversation"]
TopicKind = Literal["vocabulary", "reading", "listening", "kana", "conversation"]
Program = Literal["jlpt", "jft", "foundation"]


class MaterialChoice(BaseModel):
    """Satu materi yang bisa dipilih. group: topic = ditulis guru, library = kamus dan kanji, bank = Question Bank, exam = Choukai."""
    key: str
    label: str
    detail: str = ""
    group: Literal["topic", "library", "bank", "exam"]
    category: str | None = None
    source: str | None = None  # judul paket audio atau dokumen asal
    questions: int = 0
    level: int | None = None  # hanya untuk bacaan: kosong = level sumbernya belum diisi
    empty: bool = False  # materi tulisan guru yang isinya ada di video


class MaterialList(BaseModel):
    items: list[MaterialChoice]
    total: int


class TopicSuggestIn(BaseModel):
    kind: TopicKind
    program: Program
    jlpt_level: int | None = Field(default=None, ge=1, le=5)
    category: str | None = Field(default=None, max_length=24)
    title: str = Field(min_length=1, max_length=120)
    request: str = Field(default="", max_length=1000)


class TopicText(BaseModel):
    meaning_id: str = Field(default="", max_length=600)
    meaning_en: str = Field(default="", max_length=600)
    text_ja: str = Field(default="", max_length=6000)
    translation_id: str = Field(default="", max_length=8000)
    translation_en: str = Field(default="", max_length=8000)
    items: list[MaterialExample] = Field(default_factory=list, max_length=12)
    ai_fields: list[str] = Field(default_factory=list, max_length=12)


class TopicIn(TopicSuggestIn, TopicText):
    from_video: bool = False  # isinya ada di video HeyGen, jadi boleh kosong


class TopicDraftOut(TopicText):
    pass


class TopicOut(TopicText):
    key: str
    id: uuid.UUID
    created: bool
    kind: TopicKind
    program: Program
    jlpt_level: int | None
    category: str | None
    title: str


class LessonOut(BaseModel):
    """Materi yang pembahasannya sudah tayang dan tidak punya halaman kelas sendiri."""
    key: str
    kind: TopicKind
    program: Program
    level: str | None
    category: str | None
    source: dict


class PatchIn(BaseModel):
    scenes: list[SceneIn] = Field(min_length=1, max_length=MAX_SCENES)
    publish: bool = False  # simpan sekaligus setujui dan tayangkan


class RejectIn(BaseModel):
    note: str = Field(default="", max_length=1000)


class Issue(BaseModel):
    level: Literal["error", "warn"]
    scene: int | None = None
    message: str


class SourceOut(BaseModel):
    key: str
    source: dict
    warnings: list[str]


class PlayerOut(BaseModel):
    """Yang diterima siswa: hanya naskah approved, tanpa data review atau token."""
    id: uuid.UUID
    key: str
    title: str
    mode: Mode
    source: dict
    scenes: list[dict]


class WatchableOut(BaseModel):
    """Kunci materi yang bisa ditonton: video Sensei dan papan bersuara (docs/160)."""
    videos: list[str]
    boards: list[str]


class AdminOut(PlayerOut):
    status: str
    error: str | None
    issues: list[Issue]
    stale: bool
    model: str | None
    tokens_in: int
    tokens_out: int
    review_note: str | None
    reviewed_at: datetime | None
    created_at: datetime
    # `scenes` berisi naskah yang bisa diedit. Opening dan penutup tetap dikirim terpisah karena tidak bisa diubah.
    opening: dict
    closing: dict


class AudioProgress(BaseModel):
    ready: int
    total: int
    working: bool


class AdminItem(BaseModel):
    id: uuid.UUID
    key: str
    kind: str  # jenis materi sumber, untuk kode BP, KJ, KK, DK, CK, KW di daftar
    title: str
    mode: Mode
    status: str
    created_at: datetime

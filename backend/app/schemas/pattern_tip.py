"""コツ setiap pola kalimat (docs/153)."""
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from app.schemas.explainer import MaterialIn

MAX_WRITE = 100
TipKey = Annotated[str, StringConstraints(pattern=r"^(grammar:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|lesson:jft-[^\s]{1,140})$")]
Line = Annotated[str, StringConstraints(strip_whitespace=True, max_length=400)]


class TipText(BaseModel):
    id: Line = ""
    en: Line = ""
    ja: Line = ""


class TipShown(TipText):
    """Yang dilihat siswa, hanya yang sudah disetujui."""
    key: str


class TipTarget(BaseModel):
    key: TipKey
    material: MaterialIn | None = Field(default=None, description="Hanya pelajaran yang isinya ada di kode frontend (JFT)")


class TipIn(TipTarget):
    content: TipText


class RewriteIn(TipTarget):
    note: str = Field(default="", max_length=500)


class WriteIn(BaseModel):
    level: int | None = Field(default=None, ge=1, le=5)
    lessons: list[TipTarget] = Field(default_factory=list, max_length=50, description="Pelajaran JFT. Kosong = pola di kelas Grammar")
    count: int = Field(ge=1, le=MAX_WRITE)
    ai: bool = Field(default=True, description="false = draf kosong yang diisi guru sendiri")


class ApproveIn(BaseModel):
    keys: list[TipKey] = Field(min_length=1, max_length=600)   # sama dengan batas satu halaman /drafts, supaya "Pilih semua" cukup satu kali


class TipCell(BaseModel):
    level: int
    total: int = Field(description="Pola di kelas Grammar level ini")
    live: int = Field(description="Sudah punya コツ yang dilihat siswa")
    todo: int = Field(description="Bisa ditulis AI sekarang")
    open: int = Field(description="Belum punya draf, termasuk yang hanya bisa ditulis guru")
    thin: int = Field(description="Materinya belum cukup untuk AI")


class TipAuto(BaseModel):
    """Pengisian otomatis untuk pola yang pembahasannya sudah tayang."""
    on: bool
    total: int = Field(description="Pola yang pembahasannya sudah disetujui")
    todo: int = Field(description="Masih akan ditulis otomatis")
    self_only: int = Field(description="Kosong dan hanya bisa ditulis sendiri: materinya kurang, gagal berulang, atau drafnya pernah dibuang")
    used: int = Field(description="Kelompok yang ditulis dalam 24 jam terakhir")
    limit: int
    size: int = Field(description="Pola paling banyak per kelompok")
    stage: int | None = Field(default=None, description="Pola per tahap yang dipilih admin. 0 = semua tanpa berhenti, kosong = belum memilih")
    left: int = Field(default=0, description="Sisa pola di tahap yang sedang berjalan")
    paused_until: datetime | None = None
    error: str | None = None


class AutoIn(BaseModel):
    on: bool
    stage: int | None = Field(default=None, ge=0, le=MAX_WRITE, description="Memulai tahap baru sebanyak ini. 0 = semua. Kosong = tahapnya tidak berubah")


class TipOverview(BaseModel):
    ai: bool
    cells: list[TipCell]
    jft: dict[str, str] = Field(description="Kunci pelajaran JFT yang sudah punya baris: live atau statusnya")
    working: int
    ready: int
    failed: int
    error: str | None
    auto: TipAuto


class TipReview(BaseModel):
    """Hasil AI memeriksa ulang tulisannya. none = ditulis atau diubah guru."""
    state: Literal["none", "match", "differ"] = "none"
    problem: str = ""


class TipOut(BaseModel):
    key: str
    pattern: str
    level: int | None
    meaning: str
    formation: str
    basis: str = Field(description="Tips ujian yang sudah tersimpan di Grammar Library")
    status: Literal["none", "queued", "writing", "failed", "ready", "done"]
    content: TipText
    live: TipText | None
    by_ai: bool
    edited: bool
    changed: bool = Field(description="Materi polanya berubah setelah コツ ditulis")
    review: TipReview
    error: str | None


class TipPage(BaseModel):
    total: int
    good: list[str] = Field(description="Draf yang lolos pemeriksaan ulang dan bisa disetujui sekaligus")
    items: list[TipOut]


class Skipped(BaseModel):
    key: str
    code: Literal["gone", "changed", "empty"]


class ApproveOut(BaseModel):
    approved: int
    skipped: list[Skipped]

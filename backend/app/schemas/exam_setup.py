"""Menu "Atur ujianmu" (docs/130): satu susunan pilihan untuk Persiapan, simulasi JLPT, simulasi JFT, ujian kelas, dan kuis."""
import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.models.enums import Category

Focus = Literal["weak", "wrong", "new", "marked"]
Aid = Literal["furigana", "translation", "dictionary", "reader"]
Reveal = Literal["each", "part", "end"]
Source = Literal["auto", "next", "pick"]


class Guard(BaseModel):
    """Penjaga ujian (docs/226). limit = peringatan yang diizinkan, 0 = tanpa batas."""
    on: bool = True
    full: bool = True    # tetap di layar penuh
    leave: bool = True   # keluar halaman dicatat
    copy_: bool = Field(default=True, alias="copy")  # salin, tempel, dan klik kanan diblokir
    limit: Literal[0, 1, 3, 5] = 3
    after: Literal["record", "submit"] = "record"

    model_config = {"populate_by_name": True}


class SetupIn(BaseModel):
    kind: Literal["prep", "jlpt", "jft", "class", "quiz"]
    exam: Literal["jlpt", "jft"] = "jlpt"           # hanya dipakai Persiapan
    level: int = Field(default=5, ge=1, le=5)
    category: Category | None = None                # None = semua kelas atau semua bagian
    scale: Literal["full", "half", "mini"] = "full"  # panjang simulasi
    count: int = Field(default=20, ge=5, le=100)    # banyaknya soal untuk Persiapan, ujian kelas, dan kuis
    off: list[str] = Field(default_factory=list, max_length=20)  # baris yang tidak ikut
    focus: list[Focus] = Field(default_factory=list, max_length=4)
    minutes: int | None = Field(default=None, ge=5, le=300)
    no_limit: bool = False
    audio: Literal["once", "free"] = "once"
    aids: list[Aid] = Field(default_factory=list, max_length=4)
    reveal: Reveal = "end"
    source: Source = "auto"
    package_ids: list[uuid.UUID] = Field(default_factory=list, max_length=500)
    unverified: bool = False
    ai_analysis: bool = True
    seed: int = Field(default=0, ge=0, le=2**31 - 1)
    guard: Guard | None = None                      # None = bawaan jenisnya

    @property
    def is_jft(self) -> bool:
        return self.kind == "jft" or (self.kind == "prep" and self.exam == "jft")

    @property
    def is_sim(self) -> bool:
        return self.kind in ("jlpt", "jft")


class SetupKind(BaseModel):
    """Satu 問題 atau jenis soal: jumlah di format ujian, dan jumlah yang benar-benar terambil."""
    key: str
    ja: str
    want: int
    got: int


class SetupRow(BaseModel):
    key: str
    ja: str
    on: bool
    listening: bool
    want: int
    got: int
    minutes: int
    kinds: list[SetupKind]


class SetupPackage(BaseModel):
    id: uuid.UUID
    title: str
    count: int      # soal yang diambil dari paket ini


class SetupPlan(BaseModel):
    rows: list[SetupRow]
    want: int
    total: int
    minutes: int | None         # None = tanpa batas waktu
    pace_minutes: int           # perkiraan lamanya, untuk jam selesai
    pool: int                   # soal yang bisa dipilih
    packages_total: int         # paket yang tersedia untuk pilihan ini
    packages: list[SetupPackage]
    matched: int | None         # soal yang cocok dengan "Soal yang diambil", None = semua
    pack: SetupPackage | None = None    # satu paket yang dikerjakan utuh (docs/250)
    running: int | None = None          # paketnya sedang dikerjakan: jawaban yang sudah masuk


class PackagePart(BaseModel):
    ja: str
    n: int


class PackageOut(BaseModel):
    id: uuid.UUID
    title: str
    folder: str | None
    questions: int
    answered: int
    done: bool
    score: int | None
    # Persiapan dan simulasi berurutan (docs/250)
    locked: bool = False
    running: bool = False
    after: str | None = None            # paket yang harus selesai dulu
    parts: list[PackagePart] = []


class PackagesOut(BaseModel):
    packages: list[PackageOut]
    next_id: uuid.UUID | None


class SetupStarted(BaseModel):
    id: uuid.UUID
    room: Literal["exam", "mock", "study"]


class SavedPart(BaseModel):
    ja: str
    n: int


class SavedSet(BaseModel):
    """Satu soal otomatis di panel riwayat."""
    id: uuid.UUID
    setup: SetupIn
    created_at: datetime
    total: int
    packages: int
    parts: list[SavedPart]
    session_id: uuid.UUID       # sesi yang belum selesai, atau yang terakhir
    room: Literal["exam", "mock", "study"]
    in_progress: bool
    answered: int
    attempts: int
    score: int | None           # nilai terakhir


class PrepNumber(BaseModel):
    """Nomor paket Persiapan yang dipakai soal satu kelas dari satu sumber (docs/251)."""
    category: Category
    questions: int
    packs: list[str]

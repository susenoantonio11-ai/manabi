"""Ruang kendali akun official (docs/172)."""
import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class Item(BaseModel):
    """Satu baris di panel perhentian. Kalimatnya disusun halaman menurut bahasa situs, di sini hanya datanya."""
    title: str | None = None
    kind: str | None = Field(default=None, description="Jenis materi, kelas soal, atau program")
    level: int | None = None
    count: int | None = None
    total: int | None = None
    state: str | None = Field(default=None, description="Keadaan khusus, mis. failed atau ready")
    note: str | None = None
    at: datetime | None = None
    href: str | None = None


class Station(BaseModel):
    key: str
    count: int
    waiting: bool = Field(description="Menunggu tindakan akun official")
    items: list[Item]


class Line(BaseModel):
    key: str
    stations: list[Station]


class Board(BaseModel):
    at: datetime
    lines: list[Line]


class Switches(BaseModel):
    background: str
    levels: list[str]
    public_book: bool = Field(description="Buku kurikulum bisa dibaca semua orang, bukan hanya siswa")
    download: bool
    subtitles: bool
    tips: bool
    voice: str | None = Field(description="Voice ID suara resmi, kosong = suara server")


class AiUse(BaseModel):
    purpose: str
    calls: int


class Machine(BaseModel):
    calls: int
    errors: int
    uses: list[AiUse]
    worker: str = Field(description="on | off (belum dipasang) | lost (tidak menjawab)")
    working: int
    queued: int
    voices: list[str]
    mail: bool
    captcha: bool = Field(default=False, description="Centang bukan robot menyala (docs/235)")
    login_fails: int = Field(default=0, description="Login gagal 24 jam terakhir, termasuk ke akun yang tidak ada")
    login_places: int = Field(default=0, description="Banyaknya alamat internet asalnya")


class StudentProgram(BaseModel):
    program: str
    level: str | None


class StudentRow(BaseModel):
    id: uuid.UUID
    name: str
    student_id: str | None
    joined_at: datetime
    programs: list[StudentProgram]
    last_at: datetime | None
    days: int = Field(description="Hari hadir bulan ini")
    idle: bool = Field(description="Punya program aktif, tetapi tidak belajar 7 hari")

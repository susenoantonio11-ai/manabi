import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

BookAccess = Literal["students", "public"]
DownloadAccess = Literal["official", "students"]
DownloadKind = Literal["pdf", "voiced", "n4-pdf-1", "n4-pdf-2", "n4-pdf-3", "n4-pdf-4", "n4-voiced-1", "n4-voiced-2", "n4-voiced-3", "n4-voiced-4",
                       "n3-pdf-1", "n3-pdf-2", "n3-pdf-3", "n3-pdf-4", "n3-voiced-1", "n3-voiced-2", "n3-voiced-3", "n3-voiced-4",
                       "n2-pdf-1", "n2-pdf-2", "n2-pdf-3", "n2-pdf-4", "n2-voiced-1", "n2-voiced-2", "n2-voiced-3", "n2-voiced-4",
                       "n1-pdf-1", "n1-pdf-2", "n1-pdf-3", "n1-pdf-4", "n1-voiced-1", "n1-voiced-2", "n1-voiced-3", "n1-voiced-4",
                       "d5-pdf-1", "d5-pdf-2", "d5-voiced-1", "d5-voiced-2", "jft-pdf-1", "jft-voiced-1", "w5-pdf-1", "w5-voiced-1"]
BookSlug = Literal["introduce-to-japanese", "bunpou-n4", "bunpou-n3", "bunpou-n2", "bunpou-n1", "dokkai-n5", "jft-a2", "kaiwa-n5"]
BookBlock = Literal["login_required", "student_login_required", "enrollment_required"]


class CurriculumFileOut(BaseModel):
    kind: DownloadKind
    filename: str
    size_bytes: int
    updated_at: datetime


class BookPattern(BaseModel):
    """Satu pola di buku tata bahasa dan pasangannya di Grammar Library."""
    n: int = Field(description="Nomor di buku, sama dengan QR #n4-<n>, #n3-<n>, #n2-<n>, atau #n1-<n>")
    week: int
    grammar_id: uuid.UUID


class CurriculumOut(BaseModel):
    version: uuid.UUID | None = Field(description="Buku yang tayang, kosong = belum diunggah")
    access: BookAccess
    blocked: BookBlock | None = Field(description="Alasan isi buku belum bisa dibuka, kosong = boleh dibuka")
    anchors: dict[str, str] = Field(description="Tujuan di dalam satu bagian, misalnya latihan-16 ada di hari-16. Hanya untuk yang boleh membuka")
    lessons: bool = Field(description="Paketnya memuat isi untuk Smart Classroom: Introduce to Japanese (docs/142), kelas Reading (docs/161), kelas Buku Persiapan JFT (docs/192), atau Daily Conversation Class (docs/248)")
    patterns: list[BookPattern] = Field(description="Hanya buku tata bahasa (docs/144): urutan polanya untuk Grammar Smart Classroom")
    with_video: list[uuid.UUID] = Field(default=[], description="Hanya buku tata bahasa (docs/147): pola yang sudah punya video, tetap di kelas walau tidak ada di buku")
    download_access: DownloadAccess
    downloads: list[CurriculumFileOut] | None = Field(description="Berkas buku yang bisa diunduh, null = akun ini tidak boleh mengunduh")


class DownloadUrlOut(BaseModel):
    url: str


class CurriculumAccessIn(BaseModel):
    access: BookAccess


class DownloadAccessIn(BaseModel):
    access: DownloadAccess


class CurriculumBookIn(BaseModel):
    key: str = Field(max_length=512, description="Key paket ZIP di object storage")
    filename: str = Field(min_length=1, max_length=255)


class CurriculumBookOut(BaseModel):
    id: uuid.UUID
    slug: BookSlug
    title: str
    edition: str
    filename: str
    size_bytes: int
    sections: int
    audio: int
    active: bool
    created_at: datetime

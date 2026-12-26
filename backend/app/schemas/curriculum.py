import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

BookAccess = Literal["students", "public"]
DownloadAccess = Literal["official", "students"]
DownloadKind = Literal["pdf", "voiced"]
BookBlock = Literal["login_required", "student_login_required", "enrollment_required"]


class CurriculumFileOut(BaseModel):
    kind: DownloadKind
    filename: str
    size_bytes: int
    updated_at: datetime


class CurriculumOut(BaseModel):
    version: uuid.UUID | None = Field(description="Buku yang tayang, kosong = belum diunggah")
    access: BookAccess
    blocked: BookBlock | None = Field(description="Alasan isi buku belum bisa dibuka, kosong = boleh dibuka")
    anchors: dict[str, str] = Field(description="Tujuan di dalam satu bagian, misalnya latihan-16 ada di hari-16. Hanya untuk yang boleh membuka")
    lessons: bool = Field(description="Paketnya memuat isi untuk Smart Classroom Introduce to Japanese (docs/142)")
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
    title: str
    edition: str
    filename: str
    size_bytes: int
    sections: int
    audio: int
    active: bool
    created_at: datetime

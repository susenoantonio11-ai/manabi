import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

BookAccess = Literal["students", "public"]
BookBlock = Literal["login_required", "student_login_required", "enrollment_required"]


class CurriculumOut(BaseModel):
    version: uuid.UUID | None = Field(description="Buku yang tayang, kosong = belum diunggah")
    access: BookAccess
    blocked: BookBlock | None = Field(description="Alasan isi buku belum bisa dibuka, kosong = boleh dibuka")
    anchors: dict[str, str] = Field(description="Tujuan di dalam satu bagian, misalnya latihan-16 ada di hari-16. Hanya untuk yang boleh membuka")


class CurriculumAccessIn(BaseModel):
    access: BookAccess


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

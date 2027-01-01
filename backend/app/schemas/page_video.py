import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

# Tempat video di halaman. Nama dan alamat halamannya di frontend/src/lib/page-videos.ts, keduanya harus sama.
# "class-guide" = video panduan semua kelas, "guide-*" = pengganti khusus satu kelas.
Slot = Literal["home-promo", "home-film", "home-classroom", "home-exam", "jlpt-demo", "jft-demo", "class-guide", "classroom-promo", "exam-promo", "guide-intro", "guide-jft", "guide-lesson", "guide-kanji-learn", "guide-kanji-practice",
               "guide-grammar-learn", "guide-grammar-practice", "guide-vocabulary-learn", "guide-reading", "guide-choukai-learn", "guide-choukai-practice"]


class PageVideoFacts(BaseModel):
    slot: Slot
    filename: str = Field(min_length=1, max_length=255)
    width: int = Field(gt=0, le=8192)
    height: int = Field(gt=0, le=8192)
    duration: float = Field(gt=0, le=4 * 3600)


class PageVideoIn(PageVideoFacts):
    video: str = Field(max_length=512, description="Key video di object storage")
    poster: str = Field(max_length=512, description="Key gambar sampul (JPG) di object storage")


class PageVideoOut(BaseModel):
    id: uuid.UUID
    slot: Slot
    url: str
    poster: str
    width: int
    height: int
    duration: float


class SenseiVideoOut(BaseModel):
    """Video pembahasan yang dikelola di Add Material, di sini hanya daftarnya."""
    id: uuid.UUID
    key: str
    title: str
    level: str | None
    lang: str
    status: Literal["approved", "review"]


class PageVideoAdminOut(PageVideoOut):
    active: bool
    filename: str
    size_bytes: int
    created_at: datetime

"""Buku kurikulum membaca (読解 N5, docs/161). Isi bukunya dibaca di halaman Kurikulum lewat curriculum_book, sedangkan berkas
`kelas.json` di paket yang sama mengisi kelas Reading di Smart Classroom: satu pertemuan buku menjadi satu pelajaran, lengkap dengan
bacaan utama, kata, dan 15 soalnya. Kunci soalnya tercetak di buku, jadi soalnya tidak pernah masuk Question Bank atau simulasi."""
from pydantic import BaseModel, ConfigDict, Field

BOOKS = {"dokkai-n5": 5}  # slug dan level bacaannya
VOLUMES = 2  # setiap buku membaca terdiri dari dua jilid
FORMAT = "manabi-reading/1"
Text = Field(min_length=1, max_length=4000)


class BookQuestion(BaseModel):
    passage: str = Text
    ask: str = Field(min_length=1, max_length=400)
    options: list[str] = Field(min_length=4, max_length=4)
    answer: int = Field(ge=1, le=4)
    why: str = Field(max_length=2000)


class BookLesson(BaseModel):
    n: int
    week: int
    name: str = Field(min_length=1, max_length=200, description="Judul pertemuan dalam bahasa Indonesia")
    goal: str = Field(max_length=600)
    title: str = Field(max_length=120, description="Judul bacaan utama, kosong di pertemuan gerbang")
    lines: list[tuple[str, str]] = Field(max_length=60, description="Kalimat bacaan utama dan artinya")
    words: list[tuple[str, str, str]] = Field(max_length=60, description="Kata, cara baca, arti")
    quiz: list[BookQuestion] = Field(max_length=20)


class ReadingBook(BaseModel):
    model_config = ConfigDict(extra="ignore")
    format: str
    lessons: list[BookLesson] = Field(min_length=1, max_length=120)


def parse(raw: bytes) -> ReadingBook:
    """ValueError bila isinya tidak lengkap (pydantic dan json sama-sama turunannya)."""
    b = ReadingBook.model_validate_json(raw)
    if b.format != FORMAT or [x.n for x in b.lessons] != list(range(1, len(b.lessons) + 1)):
        raise ValueError("kelas.json tidak lengkap")
    return b

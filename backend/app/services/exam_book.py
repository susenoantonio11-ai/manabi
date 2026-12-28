"""Buku persiapan ujian (Persiapan JFT-Basic A2, docs/192). Isi bukunya dibaca di halaman Kurikulum lewat curriculum_book, sedangkan
berkas `kelas.json` di paket yang sama mengisi kelas Buku Persiapan di Smart Classroom: satu pertemuan buku menjadi satu pelajaran
dengan soalnya, dan soal mendengar menunjuk potongan suara di paket. Kunci soalnya tercetak di buku, jadi soalnya tidak pernah
masuk Question Bank atau simulasi."""
from pydantic import BaseModel, ConfigDict, Field

BOOKS = {"jft-a2": "jft"}  # slug dan awalan alamat tercetaknya (#jft-1 sampai #jft-60)
VOLUMES = 1
FORMAT = "manabi-exam/1"


class BookQuestion(BaseModel):
    clip: str = Field(max_length=12, pattern=r"^(a\d{1,3})?$", description="Potongan suara soal mendengar di suara/j<pertemuan>.mp3, kosong = soal tanpa suara")
    passage: str = Field(max_length=4000, description="Teks, tabel, atau naskah yang dibaca sebelum menjawab, boleh kosong")
    ask: str = Field(min_length=1, max_length=600)
    options: list[str] = Field(min_length=3, max_length=4)
    answer: int = Field(ge=1, le=4)
    why: str = Field(max_length=2000)
    script: str = Field(default="", max_length=4000, description="Naskah suaranya, baru tampil sesudah soalnya dijawab")


class BookLesson(BaseModel):
    n: int
    week: int
    part: int = Field(ge=0, le=9, description="Bagian buku, 0 = pengantar")
    name: str = Field(min_length=1, max_length=200, description="Judul pertemuan dalam bahasa Indonesia")
    goal: str = Field(max_length=600)
    quiz: list[BookQuestion] = Field(max_length=80)


class BookPart(BaseModel):
    n: int
    name: str = Field(min_length=1, max_length=120)
    ja: str = Field(max_length=40)


class ExamBook(BaseModel):
    model_config = ConfigDict(extra="ignore")
    format: str
    parts: list[BookPart] = Field(min_length=1, max_length=10)
    lessons: list[BookLesson] = Field(min_length=1, max_length=120)


def parse(raw: bytes, audio: list[str]) -> ExamBook:
    """ValueError bila isinya tidak lengkap (pydantic dan json sama-sama turunannya). Soal mendengar wajib punya suaranya di paket."""
    b = ExamBook.model_validate_json(raw)
    parts = {p.n for p in b.parts}
    ok = b.format == FORMAT and [x.n for x in b.lessons] == list(range(1, len(b.lessons) + 1))
    for x in b.lessons:
        ok = ok and x.part in parts and all(q.answer <= len(q.options) and (not q.clip or f"j{x.n}" in audio) for q in x.quiz)
    if not ok:
        raise ValueError("kelas.json tidak lengkap")
    return b

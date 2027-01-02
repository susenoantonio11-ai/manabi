"""Buku kurikulum percakapan 会話 (docs/248). Isi bukunya dibaca di halaman Kurikulum lewat curriculum_book, sedangkan berkas `kelas.json`
di paket yang sama mengisi Daily Conversation Class: satu pertemuan buku menjadi satu pelajaran dengan percakapan bergambar, kata, dan soal
mendengarnya. Gambarnya ada di bagian `<awalan>-<n>-gambar` supaya kelas.json tetap kecil. Kunci soalnya tercetak di buku, jadi soalnya
tidak pernah masuk Question Bank atau simulasi."""
from pydantic import BaseModel, ConfigDict, Field

BOOKS = {"kaiwa-n5": 5}  # slug dan perkiraan level, awalan alamat tercetaknya #w5-1 sampai #w5-40
VOLUMES = 1
FORMAT = "manabi-conversation/1"
_SOUND = r"^[a-z0-9-]{1,40}$"
Clip = tuple[float, float]


class TalkLine(BaseModel):
    who: str = Field(min_length=1, max_length=20, description="Tokoh yang berbicara, sama dengan data-t di gambarnya")
    name: str = Field(min_length=1, max_length=40)
    ja: str = Field(min_length=1, max_length=300, description="Kanji diikuti bacaannya di dalam kurung kurawal")
    tr: str = Field(min_length=1, max_length=400)
    panel: str = Field(max_length=40, description="Kunci gambar di bagian gambar")
    knot: str = Field(default="", max_length=60, description="Simpul percakapan, misalnya Tanda mendengar")
    pause: int = Field(ge=0, le=5000, description="Jeda sesudah kalimat ini dalam milidetik")
    at: Clip = Field(description="Detik mulai dan lama di berkas suara percakapannya")


class Talk(BaseModel):
    id: str = Field(pattern=_SOUND)
    title: str = Field(min_length=1, max_length=120)
    note: str = Field(max_length=600, description="Tempat, waktu, dan ceritanya")
    sound: str = Field(pattern=_SOUND)
    ambience: str = Field(default="", max_length=40, description="Suara suasana yang diputar berulang, kosong = tanpa suasana")
    lines: list[TalkLine] = Field(min_length=2, max_length=40)


class HeardQuestion(BaseModel):
    kind: int = Field(ge=1, le=4, description="Bentuk soal mendengar: 1 tugas, 2 poin, 3 ucapan, 4 jawaban cepat")
    sound: str = Field(pattern=_SOUND)
    at: Clip
    options: list[str] = Field(min_length=3, max_length=4, description="Teks pilihan. Pilihan yang hanya terdengar atau bergambar baru ditulis sesudah dijawab")
    shown: bool = Field(description="Pilihannya tertulis di soal")
    pictures: list[str] = Field(default=[], max_length=4, description="Kunci gambar: satu adegan, atau satu gambar untuk setiap pilihan")
    answer: int = Field(ge=1, le=4)
    why: str = Field(max_length=2000)
    script: str = Field(min_length=1, max_length=4000, description="Naskah suaranya, baru tampil sesudah soalnya dijawab")


SAID_KEYS = ["s1", "s2", "s3", "s4", "m1", "a1", "m2", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9", "a10", "a11", "a12", "s5", "s6", "s7", "s8", "s9", "s10", "s11"]
TURN_KEYS = [f"t{i}" for i in range(1, 12)]


class SpokenLine(BaseModel):
    ja: str = Field(min_length=1, max_length=300)
    tr: str = Field(min_length=1, max_length=400)
    at: Clip = Field(description="Detik mulai dan lama di berkas suara kelas bicaranya")


class Reply(BaseModel):
    ja: str = Field(min_length=1, max_length=300)
    intent: str = Field(min_length=1, max_length=200, description="Niat jawabannya, tertulis di tombol saran")
    tr: str = Field(min_length=1, max_length=400)


class Speak(BaseModel):
    """Kelas bicara 話す pertemuan ini (docs/249). Susunan percakapannya tetap: 25 ucapan dan 11 giliran siswa dengan dua arah jawaban."""
    big: str = Field(min_length=1, max_length=80, description="Judul Jepang di layar pembuka")
    title: str = Field(min_length=1, max_length=160)
    call: tuple[str, str] = Field(description="Judul dan keterangan bagian 場面")
    card: tuple[str, str, str, str] = Field(description="Kartu tugas bagian 場面: judul, keterangan, dua hal yang harus disepakati")
    sound: str = Field(pattern=_SOUND)
    said: dict[str, SpokenLine]
    turns: dict[str, tuple[Reply, Reply]]


class BookLesson(BaseModel):
    n: int
    week: int = Field(ge=1, le=20)
    name: str = Field(min_length=1, max_length=200)
    goal: str = Field(max_length=600)
    phrase: tuple[str, str] = Field(description="Kalimat kunci pertemuan ini dan artinya")
    talks: list[Talk] = Field(min_length=1, max_length=12)
    words: list[tuple[str, str, str]] = Field(max_length=80, description="Tulisan, cara baca, arti")
    quiz: list[HeardQuestion] = Field(max_length=60)
    speak: Speak | None = Field(default=None, description="Kelas bicara 話す. Kosong = pertemuan ini belum punya kelas bicaranya")


class ConversationBook(BaseModel):
    model_config = ConfigDict(extra="ignore")
    format: str
    lessons: list[BookLesson] = Field(min_length=1, max_length=120)


def parse(raw: bytes, audio: list[str], sections: list[str]) -> ConversationBook:
    """ValueError bila isinya tidak lengkap (pydantic dan json sama-sama turunannya). Setiap percakapan dan soal wajib punya suara dan gambarnya di paket."""
    b = ConversationBook.model_validate_json(raw)
    ok = b.format == FORMAT and [x.n for x in b.lessons] == list(range(1, len(b.lessons) + 1))
    for x in b.lessons:
        sounds = {t.sound for t in x.talks} | {t.ambience for t in x.talks if t.ambience} | {q.sound for q in x.quiz}
        if x.speak:
            sounds.add(x.speak.sound)
            ok = ok and sorted(x.speak.said) == sorted(SAID_KEYS) and sorted(x.speak.turns) == sorted(TURN_KEYS)
        ok = ok and sounds <= set(audio) and any(s.endswith(f"-{x.n}-gambar") for s in sections) and all(q.answer <= len(q.options) for q in x.quiz)
    if not ok:
        raise ValueError("kelas.json tidak lengkap")
    return b

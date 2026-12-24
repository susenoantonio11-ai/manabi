"""Paket soal siap pakai: satu ZIP berisi pack.json, gambar, dan audio (docs/104). Bentuknya diperiksa di sini.

Berkas ZIP berisi kunci jawaban, jadi hanya diunggah lewat halaman admin dan tidak pernah masuk ke repo.
"""
import json
import re
import zipfile
from pathlib import Path, PurePosixPath
from typing import Literal

from pydantic import BaseModel, Field, ValidationError, field_validator, model_validator

from app.ai.study_reader import LANG_NAME
from app.models.enums import Category

FORMAT = "manabi-exam-pack/1"
MAX_QUESTIONS = 500
MAX_FILE = 200 * 1024 * 1024
MAX_JSON = 20 * 1024 * 1024
IMAGES = {"png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "webp": "image/webp"}
AUDIO = {"mp3": "audio/mpeg", "m4a": "audio/mp4", "wav": "audio/wav"}
CATEGORY = {"conversation_expression": Category.GRAMMAR, "listening": Category.LISTENING, "reading": Category.READING}


class PackError(ValueError):
    pass


def _ext(path: str) -> str:
    return PurePosixPath(path).suffix.lower().lstrip(".")


class PackOption(BaseModel):
    text: str | None = Field(default=None, max_length=1000)
    image: str | None = None

    @model_validator(mode="after")
    def _any(self):
        self.text = (self.text or "").strip() or None
        if not self.text and not self.image:
            raise ValueError("pilihan harus berisi teks atau gambar")
        return self


class PackQuestion(BaseModel):
    number: int = Field(ge=1)
    section: Literal["script_vocabulary", "conversation_expression", "listening", "reading"]
    category: Literal["kanji", "vocabulary"] | None = None
    question_type: str | None = Field(default=None, max_length=48)
    instruction: dict[str, str]
    passage_ja: str | None = Field(default=None, max_length=20000)
    stem_ja: str | None = Field(default=None, max_length=4000)   # boleh kosong di listening dan reading; bagian yang diuji: <u>...</u>
    image: str | None = None
    image_description_id: str | None = Field(default=None, max_length=4000)
    audio: str | None = None
    script_ja: str | None = Field(default=None, max_length=20000)
    options: list[PackOption] = Field(min_length=2, max_length=6)
    answer: int = Field(ge=1)
    explanation_id: str | None = Field(default=None, max_length=20000)
    translation_id: str | None = Field(default=None, max_length=8000)
    group: str | None = Field(default=None, max_length=32)

    @field_validator("instruction")
    @classmethod
    def _langs(cls, v: dict[str, str]) -> dict[str, str]:
        v = {k: t.strip() for k, t in v.items() if t.strip()}
        if "en" not in v:
            raise ValueError("instruction wajib punya bahasa Inggris (en)")
        if unknown := set(v) - set(LANG_NAME):
            raise ValueError(f"kode bahasa tidak dikenal: {', '.join(sorted(unknown))}")
        return v

    @model_validator(mode="after")
    def _rules(self):
        if self.answer > len(self.options):
            raise ValueError("answer di luar jumlah pilihan")
        if self.section == "script_vocabulary" and self.category is None:
            raise ValueError("category (kanji atau vocabulary) wajib di script_vocabulary")
        self.stem_ja = (self.stem_ja or "").strip() or None
        if self.stem_ja is None and self.section not in ("listening", "reading"):
            raise ValueError("stem_ja wajib di bagian ini")
        if self.section == "listening" and not self.audio:
            raise ValueError("soal listening wajib punya audio")
        if self.section == "listening" and self.passage_ja:
            raise ValueError("soal listening memakai script_ja, bukan passage_ja")
        if self.image and not self.image_description_id:
            raise ValueError("image_description_id wajib bila ada gambar")
        for i, o in enumerate(self.options, 1):
            o.text = o.text or f"絵{i}"
        if len({o.text for o in self.options}) != len(self.options):
            raise ValueError("teks pilihan tidak boleh kembar")
        for path, allowed in [(self.image, IMAGES), (self.audio, AUDIO), *((o.image, IMAGES) for o in self.options)]:
            if path and _ext(path) not in allowed:
                raise ValueError(f"jenis berkas tidak didukung: {path}")
        return self

    @property
    def stem(self) -> tuple[str, str | None]:
        """(teks soal polos, bagian bergaris bawah). Tanpa kalimat Jepang, instruksinya sendiri yang menjadi teks soal."""
        text = self.stem_ja or self.instruction["en"]
        mark = re.search(r"<u>(.+?)</u>", text, re.S)
        return re.sub(r"</?u>", "", text), mark[1][:64] if mark else None

    @property
    def files(self) -> list[str]:
        return [p for p in (self.image, self.audio, *(o.image for o in self.options)) if p]

    @property
    def db_category(self) -> Category:
        return CATEGORY.get(self.section) or Category(self.category)


class Pack(BaseModel):
    format: Literal["manabi-exam-pack/1"]
    program: Literal["jft"]
    title: str = Field(min_length=1, max_length=160)
    credits: list[str] = Field(default_factory=list, max_length=20)
    questions: list[PackQuestion] = Field(min_length=1, max_length=MAX_QUESTIONS)

    @model_validator(mode="after")
    def _numbers(self):
        nums = [q.number for q in self.questions]
        if len(set(nums)) != len(nums):
            raise ValueError("nomor soal tidak boleh kembar")
        self.questions.sort(key=lambda q: q.number)
        groups = [q.group for i, q in enumerate(self.questions) if q.group and (i == 0 or self.questions[i - 1].group != q.group)]
        if len(set(groups)) != len(groups):
            raise ValueError("soal dalam satu group harus bernomor urut")
        return self


def read(path: Path) -> tuple[Pack, dict[str, bytes]]:
    """Baca dan periksa ZIP. Mengembalikan isi paket dan berkas yang dipakai soalnya."""
    try:
        with zipfile.ZipFile(path) as z:
            sizes = {i.filename: i.file_size for i in z.infolist()}
            if "pack.json" not in sizes or sizes["pack.json"] > MAX_JSON:
                raise PackError("pack.json tidak ada di dalam ZIP atau terlalu besar")
            pack = Pack.model_validate(json.loads(z.read("pack.json")))
            names = {n for q in pack.questions for n in q.files}
            if missing := sorted(n for n in names if n not in sizes):
                raise PackError(f"Berkas tidak ada di dalam ZIP: {', '.join(missing[:5])}")
            if sum(sizes[n] for n in names) > MAX_FILE:
                raise PackError("Gambar dan audio di dalam paket terlalu besar")
            return pack, {n: z.read(n) for n in names}
    except ValidationError as e:
        first = e.errors()[0]
        where = first["loc"]
        no = f"Soal ke-{where[1] + 1}: " if len(where) > 1 and where[0] == "questions" and isinstance(where[1], int) else ""
        raise PackError(f"{no}{'.'.join(map(str, where[2:] if no else where))} {first['msg']}".strip()) from e
    except (zipfile.BadZipFile, json.JSONDecodeError, UnicodeDecodeError, RuntimeError, NotImplementedError) as e:
        raise PackError("Berkas ZIP atau pack.json tidak bisa dibaca") from e

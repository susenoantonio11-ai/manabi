"""Memeriksa arti buatan AI (docs/183)."""
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Kind = Literal["kanji", "word", "sentence"]
Lang = Literal["id", "ja", "zh", "ko", "vi", "th", "tl", "my", "km", "ne", "es"]
MAX_CHECK = 100


class MeaningCell(BaseModel):
    kind: Kind
    level: int = Field(description="5 sampai 1, 0 = di luar daftar level")
    open: int = Field(description="Masih tulisan AI yang belum diperiksa")
    done: int = Field(description="Sudah diperiksa akun official")


class MeaningOverview(BaseModel):
    langs: dict[str, int] = Field(description="Arti yang belum diperiksa per bahasa, hanya bahasa yang punya")
    cells: list[MeaningCell] = Field(description="Hitungan di bahasa yang dipilih")


class MeaningItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    kind: Kind
    ja: str
    reading: str
    level: int
    text: str
    english: str | None = None


class MeaningPage(BaseModel):
    total: int
    items: list[MeaningItem]


class MeaningIn(BaseModel):
    kind: Kind
    ja: str = Field(min_length=1, max_length=2000)
    reading: str = Field(default="", max_length=200)
    was: str = Field(max_length=4000, description="Arti yang sedang dilihat pemeriksa, supaya arti yang sudah berubah tidak ikut disetujui")
    text: str = Field(max_length=1000)

    @field_validator("text")
    @classmethod
    def _filled(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Artinya belum diisi")
        return v.strip()


class CheckIn(BaseModel):
    lang: Lang
    items: list[MeaningIn] = Field(min_length=1, max_length=MAX_CHECK)


class CheckOut(BaseModel):
    checked: int
    changed: int = Field(description="Tidak disimpan karena artinya sudah berubah sejak halaman dibuka")

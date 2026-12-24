from typing import Literal

from pydantic import BaseModel

SubtitleLang = Literal["id", "en", "ja", "zh", "ko", "vi", "th", "tl", "my", "km", "ne", "es"]


class SubtitleIn(BaseModel):
    lang: SubtitleLang


class SubtitleLineOut(BaseModel):
    source: str
    text: str
    tokens: list[dict]


class SubtitlesOut(BaseModel):
    lang: SubtitleLang
    state: Literal["ready", "making"]
    lines: list[SubtitleLineOut]


class DubIn(SubtitleIn):
    retry: bool = False  # siswa menekan Coba lagi


class DubOut(BaseModel):
    """translating dan making = tanyakan lagi sebentar lagi."""
    lang: SubtitleLang
    state: Literal["translating", "making", "ready", "failed"]
    done: int = 0
    total: int = 0
    url: str | None = None
    credits: list[str] = []  # mesin suara yang wajib disebut
    message: str | None = None

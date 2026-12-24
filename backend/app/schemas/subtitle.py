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

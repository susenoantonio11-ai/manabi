from typing import Literal

from pydantic import BaseModel, Field, field_validator


class GuideMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class GuideIn(BaseModel):
    messages: list[GuideMessage] = Field(min_length=1, max_length=9)
    lang: Literal["id", "en", "ja", "ko", "vi", "es"]
    spoken: bool = False  # percakapan suara (docs/201): jawabannya pendek, kalimatnya boleh dibacakan

    @field_validator("messages")
    @classmethod
    def _last_is_question(cls, v: list[GuideMessage]) -> list[GuideMessage]:
        last = v[-1]
        if last.role != "user" or not last.content.strip():
            raise ValueError("Pesan terakhir harus dari pengunjung")
        if len(last.content) > 500:
            raise ValueError("Pertanyaan paling panjang 500 huruf")
        return v


class GuideStatus(BaseModel):
    configured: bool


class SpeechLine(BaseModel):
    text: str = Field(min_length=1, max_length=300)
    key: str = Field(max_length=64)


class GuideOut(BaseModel):
    reply: str
    links: list[str]
    speech: list[SpeechLine] = []


class VoiceIn(SpeechLine):
    lang: Literal["id", "en", "ja", "ko", "vi", "es"]
    voice: Literal["male", "female"] = "male"

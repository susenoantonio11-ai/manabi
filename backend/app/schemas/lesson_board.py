"""Papan pelajaran di Smart Classroom (docs/149). Bentuk tulisannya sama dengan papan video."""
from pydantic import BaseModel, Field, model_validator

from app.schemas.explainer import KEY_RE
from app.schemas.explainer_video import CaptionIn, light


class BoardIn(BaseModel):
    key: str = Field(pattern=KEY_RE)
    captions: list[CaptionIn] = Field(min_length=1, max_length=200)

    @model_validator(mode="after")
    def _light(self):
        light(self.captions)
        return self


class BoardOut(BaseModel):
    key: str
    captions: list[dict]

from typing import Literal

from pydantic import BaseModel, Field

Room = Literal["n5", "n4", "n3", "n2", "n1", "jft"]


class StockRow(BaseModel):
    room: Room
    packages: int
    questions: dict[str, int] = Field(description="Jumlah soal per kelas")
    simulations: int = Field(description="Simulasi penuh yang bisa disusun tanpa soal yang sama")


class StockOut(BaseModel):
    rows: list[StockRow]


class StockAdminOut(StockOut):
    shown: list[Room]


class StockIn(BaseModel):
    shown: list[Room] = Field(max_length=6)

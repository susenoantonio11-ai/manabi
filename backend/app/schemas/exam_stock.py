from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

Room = Literal["n5", "n4", "n3", "n2", "n1", "jft"]


class StockNew(BaseModel):
    at: datetime
    category: str
    count: int


class StockRow(BaseModel):
    room: Room
    packages: int
    questions: dict[str, int] = Field(description="Jumlah soal per kelas")
    simulations: int = Field(description="Simulasi penuh yang bisa disusun tanpa soal yang sama")
    added: list[int] = Field(description="Soal baru per hari selama 30 hari, yang terakhir hari ini (WIB)")
    new: list[StockNew] = Field(description="Tambahan terbaru, paling lama 7 hari")


class StockOut(BaseModel):
    at: datetime = Field(description="Kapan angkanya dihitung")
    rows: list[StockRow]


class StockAdminOut(StockOut):
    shown: list[Room]


class StockIn(BaseModel):
    shown: list[Room] = Field(max_length=6)

"""Jumlah paket dan soal per level di halaman promosi Smart Exam Room (docs/158).

Angkanya memakai kumpulan soal yang sama dengan menu Atur ujianmu, jadi selalu sama dengan yang bisa dikerjakan siswa.
"""
import threading
import time
import uuid
from collections import Counter
from types import SimpleNamespace

from sqlalchemy.orm import Session

from app.models.enums import Category
from app.schemas.exam_setup import SetupIn
from app.schemas.exam_stock import StockRow
from app.services import exam_setup
from app.services import mock_blueprint as bp

ROOMS = ("n5", "n4", "n3", "n2", "n1", "jft")
KEEP = 600      # detik. Menghitung ulang membaca seluruh bank soal, sedangkan halamannya dibuka siapa saja
SMALL = 5       # Sumber dengan soal kurang dari ini (mis. satu berkas audio) tidak disebut paket, supaya jumlahnya tidak membesar sendiri
# Pembaca tanpa akun: hanya soal yang memang terlihat oleh semua siswa
_VISITOR = SimpleNamespace(id=uuid.UUID(int=0))
_lock = threading.Lock()
_saved: tuple[float, list[StockRow]] | None = None


def _simulations(room: str, per: Counter) -> int:
    """Berapa simulasi penuh yang bisa disusun tanpa soal yang sama, dari kelas yang soalnya paling sedikit."""
    if room == "jft":
        need = [([c.value for c in cats], sum(n for *_, n in kinds)) for _, _, cats, kinds in bp.JFT_FORMAT]
    else:
        need = [([c.value], n) for c, n in bp.TARGET[int(room[1])].items()]
    return min(sum(per[c] for c in cats) // n for cats, n in need if n)


def _row(db: Session, room: str) -> StockRow:
    jft = room == "jft"
    level = {} if jft else {"level": int(room[1])}
    every = exam_setup.load(db, _VISITOR, SetupIn(kind="prep", exam="jft" if jft else "jlpt", **level))
    # Soal buku tidak dipakai di simulasi karena kuncinya tercetak
    sim = exam_setup.load(db, _VISITOR, SetupIn(kind="jft" if jft else "jlpt", **level))
    per = Counter(i.category for i in every.items)
    size = Counter(i.package for i in every.items if i.package in every.packages)
    return StockRow(room=room, packages=sum(n >= SMALL for n in size.values()), questions={c.value: per[c.value] for c in Category},
                    simulations=_simulations(room, Counter(i.category for i in sim.items)))


def rows(db: Session, fresh: bool = False) -> list[StockRow]:
    global _saved
    with _lock:
        if fresh or not _saved or time.monotonic() - _saved[0] > KEEP:
            _saved = (time.monotonic(), [_row(db, r) for r in ROOMS])
        return _saved[1]

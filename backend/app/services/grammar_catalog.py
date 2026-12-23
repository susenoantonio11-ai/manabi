"""Daftar nama pola kalimat JLPT N5 sampai N1 (docs/79), supaya guru cukup memilih level dan pola tanpa mengetik.

Hanya nama pola, tanpa arti dan contoh, jadi tidak disimpan di grammar_patterns dan tidak pernah tampil di halaman siswa.
Pola baru masuk ke database saat guru memakainya di Add Material. JLPT tidak menerbitkan daftar pola per level sejak 2010,
jadi levelnya perkiraan: suara terbanyak dari sumber di data/NOTICE.md, dan pola hanya masuk bila ada di dua sumber atau di
出題基準 lama."""
from collections import Counter
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.services.grammar_norm import normalize

PATH = Path(__file__).resolve().parent.parent / "data" / "grammar_catalog.txt"


@dataclass(frozen=True)
class Entry:
    pattern: str
    row: str                      # baris あいうえお untuk pengelompokan di daftar
    level: int
    keys: tuple[str, ...]         # bentuk ternormalisasi: nama pola lalu tulisan lainnya


def level_of(votes: dict[str, int]) -> int:
    """Suara terbanyak. Seri: 1級 lama berarti N1, lalu 日本語NET, lalu level yang lebih mudah."""
    now = Counter(v for k, v in votes.items() if k != "o")
    if not now:
        return votes["o"]
    top = max(now.values())
    best = [lv for lv, n in now.items() if n == top]
    if votes.get("o") == 1 and 1 in best:
        return 1
    return votes["n"] if votes.get("n") in best else max(best)


def parse(text: str) -> list[Entry]:
    out, row = [], ""
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("["):
            row = line.strip("[]")
            continue
        pattern, votes, also = (x.strip() for x in line.split("|"))
        v = {x[0]: int(x[1]) for x in votes.split()}
        # Nama yang memuat "／" juga dipakai utuh, tulisan lain dipisah dengan "／"
        keys = dict.fromkeys(normalize(x) for x in [pattern, *also.split("／")] if x)
        out.append(Entry(pattern, row, level_of(v), tuple(keys)))
    return out


@lru_cache(maxsize=1)
def entries() -> list[Entry]:
    return parse(PATH.read_text(encoding="utf-8"))

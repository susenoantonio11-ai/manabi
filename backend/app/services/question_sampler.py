"""Peluang soal yang disusun otomatis dari beberapa paket (docs/129, user 2026-12-26). Tanpa database.

1. Jumlah per jenis soal mengikuti format ujian resmi (`allocate`): sisa terbesar, tidak melebihi soal yang ada.
2. Undian acak berlapis tanpa pengembalian di dalam setiap jenis (`draw`), dua tahap:
     P(paket k) sebanding W_k x SPREAD^(soal yang sudah diambil dari k), W_k = rata-rata bobot soal yang tersisa di paket itu.
     P(soal i | paket k) = w_i / jumlah w di paket k, w = 1 - 0,9 e^(-hari/14) (`freshness`).
   Paket berisi 200 soal dan paket berisi 20 soal jadi punya peluang yang sama, dan satu paket tidak menguasai ujian.
3. Soal dari bacaan yang sama selalu ikut bersama. Tidak ada soal yang sama dua kali. Seed yang sama = hasil yang sama.
"""
import math
import random
from collections import Counter
from collections.abc import Hashable, Iterable, Mapping, Sequence
from dataclasses import dataclass

SPREAD = 0.5        # setiap soal dari satu paket membagi dua peluang paket itu di undian berikutnya
MEMORY_DAYS = 14.0
TIERS = 2


@dataclass(frozen=True)
class Candidate:
    id: Hashable
    stratum: str                        # jenis soal
    package: Hashable
    weight: float = 1.0
    group: Hashable | None = None       # bacaan bersama
    order: int = 0                      # urutan di dalam bacaan
    tier: int = 0                       # 0 diambil dulu, sisanya pengisi bila kurang


def freshness(days: float | None) -> float:
    """Bobot satu soal: 1 bila belum pernah dikerjakan, 0,1 bila baru saja, lalu naik lagi seiring lupa."""
    return 1.0 if days is None else 1 - 0.9 * math.exp(-max(0.0, days) / MEMORY_DAYS)


# ------------------------------------------------------------------ jatah

def allocate(total: int, weights: Sequence[float], caps: Sequence[int]) -> list[int]:
    """Bagi `total` sesuai bobot dengan sisa terbesar. Yang penuh berhenti, sisanya dibagikan lagi ke yang masih ada soalnya.
    Bobot 0 hanya mendapat sisa sesudah semua yang berbobot penuh."""
    out = [0] * len(weights)
    for level in ([i for i, w in enumerate(weights) if w > 0], [i for i, w in enumerate(weights) if w <= 0]):
        while (left := total - sum(out)) > 0:
            open_ = [i for i in level if out[i] < caps[i]]
            if not open_:
                break
            size = sum(weights[i] for i in open_) or len(open_)
            share = {i: left * (weights[i] or 1) / size for i in open_}
            give = {i: min(int(share[i]), caps[i] - out[i]) for i in open_}
            if not any(give.values()):      # tinggal sisa: satu per satu dari pecahan terbesar
                for i in sorted(open_, key=lambda i: (-(share[i] % 1), i))[:left]:
                    out[i] += 1
                continue
            for i, n in give.items():
                out[i] += n
    return out


# ------------------------------------------------------------------ undian

@dataclass
class _Unit:
    items: list[Candidate]
    weight: float


def _units(items: Iterable[Candidate]) -> list[_Unit]:
    groups: dict[Hashable, list[Candidate]] = {}
    for c in sorted(items, key=lambda c: str(c.id)):
        groups.setdefault(("g", c.group) if c.group is not None else ("q", c.id), []).append(c)
    return [_Unit(sorted(g, key=lambda c: (c.order, str(c.id))), sum(c.weight for c in g) / len(g)) for g in groups.values()]


def draw(pool: Iterable[Candidate], quota: Mapping[str, int], seed: int) -> list[Candidate]:
    """Undi soal sesuai jumlah tiap jenis. Urutannya mengikuti urutan jenis di `quota`."""
    rng = random.Random(seed)
    by_stratum: dict[str, list[Candidate]] = {}
    for c in pool:
        by_stratum.setdefault(c.stratum, []).append(c)
    used: Counter = Counter()
    out: list[Candidate] = []
    for stratum, want in quota.items():
        got: list[Candidate] = []
        for tier in range(TIERS):
            left = _units(c for c in by_stratum.get(stratum, ()) if c.tier == tier)
            packs: dict[Hashable, list[_Unit]] = {}
            for u in left:
                packs.setdefault(u.items[0].package, []).append(u)
            while len(got) < want and packs:
                room = want - len(got)
                fits = {k: [u for u in us if len(u.items) <= room] for k, us in packs.items()}
                options = {k: us for k, us in fits.items() if us} or packs     # bacaan yang terlalu panjang hanya bila tidak ada lagi
                live = {k: [u.weight for u in us] for k, us in options.items()}
                least = min(used[k] for k in options)
                keys = list(options)
                k = rng.choices(keys, [sum(live[k]) / len(live[k]) * SPREAD ** (used[k] - least) + 1e-300 for k in keys])[0]
                u = rng.choices(options[k], live[k])[0]
                packs[k].remove(u)
                if not packs[k]:
                    del packs[k]
                taken = u.items[:room]
                got += taken
                used[k] += len(taken)
        out += got
    return out

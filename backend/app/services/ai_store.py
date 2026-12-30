"""Hasil AI untuk teks yang sama disimpan di database, jadi AI dibayar sekali untuk semua siswa (docs/135).

Teksnya sendiri tidak disimpan, hanya sidik jarinya. Teks, bahasa, atau versi perintah AI berubah = sidik jari baru."""
import hashlib
from collections.abc import Callable

import sqlalchemy as sa
from fastapi import HTTPException
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.models import AITextResult

WAIT = "60s"  # siswa lain yang membuka teks yang sama menunggu hasil permintaan pertama paling lama segini

# Hasil yang belum lengkap hanya diingat sampai server dimulai ulang: tidak dibayar di setiap kunjungan, tidak tersimpan selamanya
_partial: dict[str, dict] = {}
PARTIAL_MAX = 256


def _find(db: Session, key: str) -> dict | None:
    hit = db.scalar(sa.select(AITextResult.content).where(AITextResult.key == key))
    return _partial.get(key) if hit is None else hit


def fingerprint(kind: str, version: str, lang: str, parts: list[str]) -> str:
    return hashlib.sha256("\x1f".join((kind, version, lang, *parts)).encode("utf-8")).hexdigest()


def have(db: Session, keys: list[str]) -> set[str]:
    """Sidik jari yang hasilnya sudah tersimpan permanen."""
    out: set[str] = set()
    todo = list(set(keys))
    for i in range(0, len(todo), 5000):
        out.update(db.scalars(sa.select(AITextResult.key).where(AITextResult.key.in_(todo[i:i + 5000]))))
    return out


def once(db: Session, kind: str, version: str, lang: str, parts: list[str],
         make: Callable[[], tuple[dict, str | None, bool]]) -> dict:
    """make memanggil AI dan mengembalikan (isi, model, lengkap). Yang tidak lengkap dipakai, tetapi tidak masuk database.

    Pemanggil yang melakukan commit. Kuncinya lepas di sana, bersamaan dengan hasilnya terlihat oleh yang menunggu."""
    key = fingerprint(kind, version, lang, parts)
    hit = _find(db, key)
    if hit is not None:
        return hit
    try:
        db.execute(sa.select(sa.func.set_config("lock_timeout", WAIT, True)))
        db.execute(sa.select(sa.func.pg_advisory_xact_lock(sa.func.hashtextextended(f"ai_text:{key}", 0))))
        db.execute(sa.select(sa.func.set_config("lock_timeout", "0", True)))
    except OperationalError as e:
        db.rollback()
        if getattr(e.orig, "sqlstate", None) != "55P03":
            raise
        raise HTTPException(503, detail={"code": "ai_busy", "message": "AI masih menyiapkan teks ini. Coba lagi sebentar lagi."}) from e
    hit = _find(db, key)
    if hit is not None:
        return hit
    content, model, complete = make()
    if complete:
        db.add(AITextResult(key=key, kind=kind, lang=lang, content=content, llm_model=model))
        db.flush()
    else:
        _partial[key] = content
        while len(_partial) > PARTIAL_MAX:
            _partial.pop(next(iter(_partial)), None)
    return content

"""Kolom yang isinya dienkripsi bila berasal dari buku soal (docs/104).

Penandanya ikut di dalam nilainya, jadi data lama dan materi biasa tidak berubah:
- SealedJSON: dict yang memuat MARK disimpan sebagai {"$sealed": "<ciphertext>"}. Setelah dibaca, MARK tetap ada, jadi
  salinan `{**d, ...}` tetap terenkripsi saat disimpan lagi. Untuk list, tiap dict diperiksa sendiri.
- SealedText: nilai bertipe SealedStr disimpan sebagai ciphertext.
Isi kolom ini tidak bisa dicari lewat SQL.
"""
import json

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.types import TypeDecorator

from app.core.content_crypto import is_sealed_text, seal_text, unseal_text

MARK = "_sealed"
_BOX = "$sealed"


class SealedStr(str):
    pass


def _pack(v):
    if isinstance(v, dict) and v.get(MARK):
        return {_BOX: seal_text(json.dumps(v, ensure_ascii=False))}
    return [_pack(x) for x in v] if isinstance(v, list) else v


def _unpack(v):
    if isinstance(v, dict) and _BOX in v:
        return json.loads(unseal_text(v[_BOX]))
    return [_unpack(x) for x in v] if isinstance(v, list) else v


class SealedJSON(TypeDecorator):
    impl = JSONB
    cache_ok = True
    comparator_factory = JSONB.Comparator

    def process_bind_param(self, value, dialect):
        return _pack(value)

    def process_result_value(self, value, dialect):
        return _unpack(value)

    def coerce_compared_value(self, op, value):
        return self.impl_instance.coerce_compared_value(op, value)


class SealedText(TypeDecorator):
    impl = sa.Text
    cache_ok = True

    def process_bind_param(self, value, dialect):
        return seal_text(value) if isinstance(value, SealedStr) else value

    def process_result_value(self, value, dialect):
        return SealedStr(unseal_text(value)) if is_sealed_text(value) else value

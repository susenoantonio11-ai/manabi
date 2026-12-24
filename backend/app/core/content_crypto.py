"""Enkripsi isi buku soal: berkas di object storage, kunci jawaban, dan hasil baca di Postgres (docs/104).

Berkas  : AES-256-GCM per potongan 1 MiB. Setiap berkas memakai kunci sendiri (HKDF dari master key + salt acak), jadi
          berkas besar bisa dibaca sebagian (geser audio) tanpa membuka seluruh isinya, dan potongan yang diubah,
          ditukar, atau dipotong ditolak.
Teks    : AES-256-GCM, dengan konteks (mis. id soal + nomor pilihan) supaya isinya tidak bisa dipindah ke baris lain.

Master key = CONTENT_ENCRYPTION_KEY (32 byte, base64) di file env server, tidak pernah di repo, database, atau log.
KUNCI HILANG = ISI TIDAK BISA DIBUKA LAGI, jadi cadangannya harus disimpan di luar server.
"""
import base64
import hashlib
import os
import struct
from collections.abc import Callable, Iterator
from functools import lru_cache
from pathlib import Path
from typing import BinaryIO

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from app.core.config import get_settings

MAGIC = b"MNBSEAL1"
CHUNK = 1024 * 1024
TAG = 16
_HEAD = struct.Struct(">8s8s16sQ")  # magic, sidik master key, salt, ukuran asli
HEADER = _HEAD.size
_TEXT = "mnbseal1:"


class ContentCryptoError(RuntimeError):
    pass


@lru_cache
def _master() -> bytes:
    s = get_settings()
    raw = s.content_encryption_key.get_secret_value().strip() if s.content_encryption_key else ""
    if raw:
        try:
            key = base64.b64decode(raw, altchars=b"-_", validate=True)
        except ValueError as e:
            raise ContentCryptoError("CONTENT_ENCRYPTION_KEY bukan base64") from e
        if len(key) != 32:
            raise ContentCryptoError("CONTENT_ENCRYPTION_KEY harus 32 byte")
        return key
    if s.environment == "production":
        raise ContentCryptoError("CONTENT_ENCRYPTION_KEY belum dipasang di server")
    return hashlib.sha256(b"manabi-dev-content:" + s.jwt_secret_key.get_secret_value().encode()).digest()


def ready() -> bool:
    try:
        _master()
        return True
    except ContentCryptoError:
        return False


def reset_cache() -> None:
    _master.cache_clear()
    _text_key.cache_clear()


def _derive(salt: bytes, info: bytes) -> bytes:
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=salt, info=info).derive(_master())


def _key_id() -> bytes:
    return hashlib.sha256(b"manabi-key-id:" + _master()).digest()[:8]


# ------------------------------------------------------------------ berkas

def sealed_size(plain: int) -> int:
    return HEADER + plain + TAG * max(1, -(-plain // CHUNK))


def _nonce(i: int) -> bytes:
    return struct.pack(">IQ", 0, i)  # aman: kunci berkas tidak pernah dipakai dua kali


def seal_stream(src: BinaryIO, dst: BinaryIO, size: int) -> None:
    head = _HEAD.pack(MAGIC, _key_id(), salt := os.urandom(16), size)
    box = AESGCM(_derive(salt, b"manabi/content-file/v1"))
    dst.write(head)
    done = 0
    for i in range(max(1, -(-size // CHUNK))):
        part = src.read(CHUNK)
        done += len(part)
        dst.write(box.encrypt(_nonce(i), part, head))
    if done != size or src.read(1):
        raise ContentCryptoError("Ukuran berkas berubah saat dienkripsi")


def seal(data: bytes) -> bytes:
    import io
    out = io.BytesIO()
    seal_stream(io.BytesIO(data), out, len(data))
    return out.getvalue()


class Sealed:
    """Pembaca berkas terenkripsi. `read(offset, n)` mengambil potongan ciphertext dari mana pun berkasnya disimpan."""

    def __init__(self, read: Callable[[int, int], bytes]):
        self._read = read
        self._head = read(0, HEADER)
        if len(self._head) != HEADER or self._head[:8] != MAGIC:
            raise ContentCryptoError("Berkas ini bukan berkas terenkripsi MANABI")
        _, kid, salt, self.size = _HEAD.unpack(self._head)
        if kid != _key_id():
            raise ContentCryptoError("Berkas dienkripsi dengan kunci lain")
        self._box = AESGCM(_derive(salt, b"manabi/content-file/v1"))

    def chunks(self, start: int = 0, end: int | None = None) -> Iterator[bytes]:
        """Isi asli byte start sampai end (tidak termasuk end)."""
        end = self.size if end is None else min(end, self.size)
        last = max(1, -(-self.size // CHUNK)) - 1
        for i in range(start // CHUNK, (max(end, start + 1) - 1) // CHUNK + 1):
            if i > last:
                return
            want = (min(CHUNK, self.size - i * CHUNK)) + TAG
            raw = self._read(HEADER + i * (CHUNK + TAG), want)
            try:
                plain = self._box.decrypt(_nonce(i), raw, self._head)
            except InvalidTag as e:
                raise ContentCryptoError("Berkas terenkripsi rusak atau diubah") from e
            yield plain[max(0, start - i * CHUNK):max(0, end - i * CHUNK)]


def unseal(data: bytes) -> bytes:
    if len(data) < HEADER:
        raise ContentCryptoError("Berkas terenkripsi terpotong")
    x = Sealed(lambda o, n: data[o:o + n])
    if len(data) != sealed_size(x.size):
        raise ContentCryptoError("Berkas terenkripsi terpotong")
    return b"".join(x.chunks())


def unseal_file(src: Path, dst: Path) -> None:
    with open(src, "rb") as f, open(dst, "wb") as out:
        def read(o: int, n: int) -> bytes:
            f.seek(o)
            return f.read(n)
        for part in Sealed(read).chunks():
            out.write(part)


# ------------------------------------------------------------------ teks

@lru_cache
def _text_key() -> bytes:
    return _derive(b"manabi-content-text", b"manabi/content-text/v1")


def seal_text(plain: str, context: str = "") -> str:
    nonce = os.urandom(12)
    return _TEXT + base64.b64encode(nonce + AESGCM(_text_key()).encrypt(nonce, plain.encode(), context.encode())).decode()


def is_sealed_text(value: object) -> bool:
    return isinstance(value, str) and value.startswith(_TEXT)


def unseal_text(token: str, context: str = "") -> str:
    raw = base64.b64decode(token[len(_TEXT):])
    try:
        return AESGCM(_text_key()).decrypt(raw[:12], raw[12:], context.encode()).decode()
    except InvalidTag as e:
        raise ContentCryptoError("Teks terenkripsi rusak atau dienkripsi dengan kunci lain") from e

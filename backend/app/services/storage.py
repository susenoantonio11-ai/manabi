"""Penyimpanan file upload. Postgres hanya menyimpan metadata (storage_backend + storage_key), isi file di sini.

- s3: object storage S3-compatible di VPS Awan (MinIO dan sejenisnya). Target produksi. Browser mengupload
  langsung ke bucket memakai form POST bertanda tangan (presigned POST, ukuran dan tipe dibatasi policy),
  lalu mendaftarkan file ke backend. File dibaca browser dan worker lewat URL GET bertanda tangan berumur pendek
  yang dibuat backend setelah cek hak akses. Bucket tetap private.
- local: disk lokal. Hanya untuk development dan test (ditolak di production).
- vercel_blob: Vercel Blob private store. Hanya untuk masa transisi, file lama dipindah ke s3 dengan
  `python -m scripts.migrate_storage_to_s3`.
"""
import hashlib
import os
import re
import uuid
from pathlib import Path

from app.core import content_crypto as crypto
from app.core.config import get_settings

_SAFE = re.compile(r"[^A-Za-z0-9._-]+")


class StorageError(RuntimeError):
    pass


def safe_name(filename: str) -> str:
    """Nama ASCII aman untuk key storage. Ekstensi dipertahankan walau nama aslinya huruf Jepang."""
    name = filename.replace("\\", "/").rsplit("/", 1)[-1]
    stem, dot, ext = name.rpartition(".")
    if not dot:
        stem, ext = name, ""
    ext = _SAFE.sub("", ext)[:10].lower()
    stem = _SAFE.sub("_", stem).strip("._-")[-70:] or "file"
    return f"{stem}.{ext}" if ext else stem


def user_prefix(user_id: uuid.UUID) -> str:
    return f"uploads/{user_id}/"


def media_prefix(user_id: uuid.UUID) -> str:
    """Folder Blob untuk Media Library (audio dan gambar), terpisah dari dokumen import."""
    return f"media/{user_id}/"


SEALED = "sealed/"


def is_sealed(key: str | None) -> bool:
    """Berkas buku soal (docs/104): isinya terenkripsi, jadi tidak pernah dibuka lewat URL langsung ke bucket."""
    return (key or "").startswith(SEALED)


def put_sealed(storage, prefix: str, filename: str, data: bytes) -> str:
    key = SEALED + new_key(prefix, filename)
    storage.put_at(key, crypto.seal(data))
    return key


def put_sealed_file(storage, prefix: str, filename: str, src: Path) -> str:
    """Untuk berkas besar: dienkripsi sepotong demi sepotong lewat berkas sementara."""
    key = SEALED + new_key(prefix, filename)
    tmp = src.with_name(f"{src.name}.sealed")
    try:
        with open(src, "rb") as f, open(tmp, "wb") as out:
            crypto.seal_stream(f, out, src.stat().st_size)
        storage.upload_file(tmp, key)
    finally:
        tmp.unlink(missing_ok=True)
    return key


def open_sealed(storage, key: str) -> crypto.Sealed:
    """Pembaca sebagian isi (geser audio) tanpa membuka seluruh berkas."""
    return crypto.Sealed(lambda offset, n: storage.read_raw(key, offset, n))


def sealed_response(backend: str, key: str, mime: str, range_header: str | None):
    """Kirim berkas terenkripsi ke browser atau worker: dibuka sepotong demi sepotong, mendukung satu Range."""
    from fastapi import HTTPException
    from fastapi.responses import Response, StreamingResponse
    try:
        box = open_sealed(get_storage(backend), key)
    except (StorageError, crypto.ContentCryptoError, OSError) as e:
        raise HTTPException(410, detail={"code": "file_missing", "message": "Berkas tidak bisa dibuka"}) from e
    start, end, status = 0, box.size - 1, 200
    headers = {"Accept-Ranges": "bytes", "Cache-Control": "private, no-store"}
    m = re.fullmatch(r"bytes=(\d*)-(\d*)", (range_header or "").strip())
    if m and (m[1] or m[2]):
        start = int(m[1]) if m[1] else max(0, box.size - int(m[2]))
        end = min(end, int(m[2])) if m[1] and m[2] else end
        if start > end:
            return Response(status_code=416, headers={"Content-Range": f"bytes */{box.size}"})
        status, headers["Content-Range"] = 206, f"bytes {start}-{end}/{box.size}"
    headers["Content-Length"] = str(end - start + 1)
    return StreamingResponse(box.chunks(start, end + 1), status, headers, mime)


def _plain(key: str, data: bytes) -> bytes:
    if not is_sealed(key):
        return data
    try:
        return crypto.unseal(data)
    except crypto.ContentCryptoError as e:
        raise StorageError(str(e)) from e


def _plain_file(key: str, dst: Path) -> Path:
    if is_sealed(key):
        raw = dst.with_name(f"{dst.name}.sealed")
        dst.replace(raw)
        try:
            crypto.unseal_file(raw, dst)
        except crypto.ContentCryptoError as e:
            dst.unlink(missing_ok=True)
            raise StorageError(str(e)) from e
        finally:
            raw.unlink(missing_ok=True)
    return dst


class LocalStorage:
    name = "local"

    def __init__(self, root: str):
        self.root = Path(root).resolve()

    def _path(self, key: str) -> Path:
        p = (self.root / key).resolve()
        if self.root not in p.parents:
            raise StorageError("Path tidak valid")
        return p

    def put(self, user_id: uuid.UUID, filename: str, data: bytes, prefix: str | None = None) -> str:
        key = f"{prefix or user_prefix(user_id)}{uuid.uuid4().hex[:12]}-{safe_name(filename)}"
        p = self._path(key)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(data)
        return key

    def head(self, key: str) -> tuple[int, str | None]:
        """(ukuran byte, content type) tanpa membaca isi file."""
        p = self._path(key)
        if not p.is_file():
            raise StorageError("File tidak ditemukan")
        return p.stat().st_size, None

    def put_at(self, key: str, data: bytes, content_type: str | None = None) -> None:
        """Simpan di key yang sudah ditentukan (cache yang alamatnya hash isi)."""
        p = self._path(key)
        p.parent.mkdir(parents=True, exist_ok=True)
        tmp = p.with_name(f"{p.name}.{uuid.uuid4().hex[:8]}.tmp")
        tmp.write_bytes(data)
        tmp.replace(p)

    def upload_file(self, src: Path, key: str, content_type: str | None = None) -> None:
        self.put_at(key, Path(src).read_bytes(), content_type)

    def read_raw(self, key: str, offset: int, n: int) -> bytes:
        with open(self.path_of(key), "rb") as f:
            f.seek(offset)
            return f.read(n)

    def path_of(self, key: str) -> Path:
        p = self._path(key)
        if not p.is_file():
            raise StorageError("File tidak ditemukan di storage")
        return p

    def get(self, key: str) -> bytes:
        try:
            return _plain(key, self._path(key).read_bytes())
        except FileNotFoundError as e:
            raise StorageError("File tidak ditemukan di storage") from e

    def download_to(self, key: str, dst: Path) -> Path:
        import shutil
        shutil.copyfile(self.path_of(key), dst)
        return _plain_file(key, Path(dst))

    def delete(self, key: str) -> None:
        try:
            self._path(key).unlink()
        except FileNotFoundError:
            pass


class VercelBlobStorage:
    name = "vercel_blob"

    def put(self, user_id: uuid.UUID, filename: str, data: bytes, prefix: str | None = None) -> str:
        from vercel.blob.sync import put_blob
        res = put_blob(f"{prefix or user_prefix(user_id)}{safe_name(filename)}", data, access="private", add_random_suffix=True)
        return res.pathname

    def head(self, key: str) -> tuple[int, str | None]:
        """(ukuran byte, content type) tanpa mengunduh isi file."""
        from vercel.blob.sync import BlobError, head_blob
        try:
            r = head_blob(key)
        except BlobError as e:
            raise StorageError(f"File tidak ditemukan di Blob: {type(e).__name__}") from e
        return r.size, r.content_type

    def get(self, key: str) -> bytes:
        from vercel.blob.sync import BlobError, get_blob
        try:
            return get_blob(key, access="private").body
        except BlobError as e:
            raise StorageError(f"Gagal membaca file dari Blob: {type(e).__name__}") from e

    def download_to(self, key: str, dst: Path) -> Path:
        """Unduh bertahap ke file (dipakai worker) agar video besar tidak dimuat utuh ke RAM."""
        from vercel.blob.sync import BlobError, stream_blob
        try:
            with stream_blob(key, access="private") as dl, open(dst, "wb") as f:
                for chunk in dl:
                    f.write(chunk)
        except BlobError as e:
            raise StorageError(f"Gagal mengunduh file dari Blob: {type(e).__name__}") from e
        return dst

    def delete(self, key: str) -> None:
        from vercel.blob.sync import BlobError, delete_blob
        try:
            delete_blob(key)
        except BlobError:
            pass


def new_key(prefix: str, filename: str) -> str:
    """Key unik di dalam prefix milik user. Nama asli disimpan terpisah di Postgres."""
    return f"{prefix}{uuid.uuid4().hex[:16]}-{safe_name(filename)}"


class S3Storage:
    """Object storage S3-compatible (VPS Awan). Semua operasi memakai bucket private."""
    name = "s3"

    def __init__(self, settings=None):
        s = settings or get_settings()
        if not (s.s3_bucket and s.s3_endpoint_url):
            raise StorageError("Object storage S3 belum dikonfigurasi")
        self.bucket = s.s3_bucket
        self.get_ttl = s.s3_presign_get_seconds
        self.upload_ttl = s.s3_presign_upload_seconds
        self._client = self._make(s, s.s3_endpoint_url)
        # URL presigned ditandatangani untuk host publik (browser/worker), bukan host internal docker
        public = s.s3_public_endpoint_url or s.s3_endpoint_url
        self._signer = self._client if public == s.s3_endpoint_url else self._make(s, public)

    @staticmethod
    def _make(s, endpoint: str):
        import boto3
        from botocore.config import Config
        return boto3.client(
            "s3", endpoint_url=endpoint, region_name=s.s3_region,
            aws_access_key_id=s.s3_access_key_id.get_secret_value() if s.s3_access_key_id else None,
            aws_secret_access_key=s.s3_secret_access_key.get_secret_value() if s.s3_secret_access_key else None,
            config=Config(signature_version="s3v4", s3={"addressing_style": "path" if s.s3_force_path_style else "auto"},
                          retries={"max_attempts": 3, "mode": "standard"}, connect_timeout=10, read_timeout=60),
        )

    @staticmethod
    def _missing(e: Exception) -> bool:
        code = str(getattr(e, "response", {}).get("Error", {}).get("Code", ""))
        return code in ("404", "NoSuchKey", "NotFound")

    def put(self, user_id: uuid.UUID, filename: str, data: bytes, prefix: str | None = None,
            content_type: str | None = None) -> str:
        from botocore.exceptions import BotoCoreError, ClientError
        key = new_key(prefix or user_prefix(user_id), filename)
        try:
            self._client.put_object(Bucket=self.bucket, Key=key, Body=data,
                                    ContentType=content_type or "application/octet-stream")
        except (BotoCoreError, ClientError) as e:
            raise StorageError(f"Gagal menyimpan file ke object storage: {type(e).__name__}") from e
        return key

    def put_at(self, key: str, data: bytes, content_type: str | None = None) -> None:
        """Simpan di key yang sudah ditentukan (cache yang alamatnya hash isi)."""
        from botocore.exceptions import BotoCoreError, ClientError
        try:
            self._client.put_object(Bucket=self.bucket, Key=key, Body=data, ContentType=content_type or "application/octet-stream")
        except (BotoCoreError, ClientError) as e:
            raise StorageError(f"Gagal menyimpan file ke object storage: {type(e).__name__}") from e

    def head(self, key: str) -> tuple[int, str | None]:
        from botocore.exceptions import BotoCoreError, ClientError
        try:
            r = self._client.head_object(Bucket=self.bucket, Key=key)
        except (BotoCoreError, ClientError) as e:
            raise StorageError(f"File tidak ditemukan di object storage: {type(e).__name__}") from e
        return int(r["ContentLength"]), r.get("ContentType")

    def get(self, key: str) -> bytes:
        from botocore.exceptions import BotoCoreError, ClientError
        try:
            return _plain(key, self._client.get_object(Bucket=self.bucket, Key=key)["Body"].read())
        except (BotoCoreError, ClientError) as e:
            raise StorageError(f"Gagal membaca file dari object storage: {type(e).__name__}") from e

    def read_head(self, key: str, n: int = 64) -> bytes:
        """Beberapa byte pertama (range GET) untuk cek magic bytes tanpa mengunduh seluruh file."""
        return self.read_raw(key, 0, n)

    def read_raw(self, key: str, offset: int, n: int) -> bytes:
        """Potongan berkas apa adanya (range GET), tanpa dekripsi."""
        from botocore.exceptions import BotoCoreError, ClientError
        try:
            return self._client.get_object(Bucket=self.bucket, Key=key, Range=f"bytes={offset}-{offset + n - 1}")["Body"].read()
        except (BotoCoreError, ClientError) as e:
            raise StorageError(f"Gagal membaca file dari object storage: {type(e).__name__}") from e

    def download_to(self, key: str, dst: Path) -> Path:
        """Unduh bertahap ke file (worker, migrasi) agar file besar tidak dimuat utuh ke RAM."""
        from botocore.exceptions import BotoCoreError, ClientError
        try:
            self._client.download_file(self.bucket, key, str(dst))
        except (BotoCoreError, ClientError) as e:
            raise StorageError(f"Gagal mengunduh file dari object storage: {type(e).__name__}") from e
        return _plain_file(key, Path(dst))

    def upload_file(self, src: Path, key: str, content_type: str | None = None) -> None:
        from botocore.exceptions import BotoCoreError, ClientError
        try:
            self._client.upload_file(str(src), self.bucket, key,
                                     ExtraArgs={"ContentType": content_type or "application/octet-stream"})
        except (BotoCoreError, ClientError) as e:
            raise StorageError(f"Gagal mengunggah file ke object storage: {type(e).__name__}") from e

    def delete(self, key: str) -> None:
        from botocore.exceptions import BotoCoreError, ClientError
        try:
            self._client.delete_object(Bucket=self.bucket, Key=key)
        except (BotoCoreError, ClientError) as e:
            if not self._missing(e):
                raise StorageError(f"Gagal menghapus file dari object storage: {type(e).__name__}") from e

    def keys(self, prefix: str) -> list[str]:
        """Paling banyak 1.000 berkas. Hanya untuk folder kecil milik satu data."""
        from botocore.exceptions import BotoCoreError, ClientError
        try:
            r = self._client.list_objects_v2(Bucket=self.bucket, Prefix=prefix)
        except (BotoCoreError, ClientError) as e:
            raise StorageError(f"Daftar berkas tidak terbaca: {type(e).__name__}") from e
        return [o["Key"] for o in r.get("Contents", [])]

    def presign_get(self, key: str, filename: str | None = None, mime: str | None = None,
                    ttl: int | None = None, attachment: bool = False) -> str:
        if is_sealed(key):
            raise StorageError("Berkas terenkripsi hanya bisa dibuka lewat server")
        params: dict = {"Bucket": self.bucket, "Key": key, "ResponseCacheControl": "private, no-store"}
        if mime:
            params["ResponseContentType"] = mime
        if filename:
            from urllib.parse import quote
            disp = "attachment" if attachment else "inline"
            # Unduhan memakai nama yang dibaca orang, jadi huruf Jepangnya tetap utuh
            params["ResponseContentDisposition"] = f"{disp}; filename*=UTF-8''{quote(filename if attachment else safe_name(filename), safe='')}"
        return self._signer.generate_presigned_url("get_object", Params=params, ExpiresIn=ttl or self.get_ttl)

    def presign_upload(self, key: str, mime: str, max_bytes: int, ttl: int | None = None) -> dict:
        """Form POST bertanda tangan: browser hanya boleh menulis key ini, dengan tipe dan batas ukuran ini.

        Field "bucket" ikut dikirim karena policy boto3 selalu memuat syarat bucket, dan Garage menolak form
        yang tidak membawa nilainya (400 "Key 'bucket' is required in policy"). AWS S3 juga menerimanya.
        """
        return self._signer.generate_presigned_post(
            self.bucket, key, Fields={"Content-Type": mime, "bucket": self.bucket},
            Conditions=[{"Content-Type": mime}, ["content-length-range", 1, max_bytes]],
            ExpiresIn=ttl or self.upload_ttl,
        )


_cache: dict[str, object] = {}

BACKENDS = ("local", "vercel_blob", "s3")


def get_storage(name: str | None = None):
    s = get_settings()
    name = name or s.resolved_storage_backend
    if name not in BACKENDS:
        raise StorageError("Penyimpanan file belum dikonfigurasi")
    if name not in _cache:
        if name == "s3":
            _cache[name] = S3Storage(s)
        elif name == "vercel_blob":
            _cache[name] = VercelBlobStorage()
        else:
            _cache[name] = LocalStorage(s.storage_local_dir)
    return _cache[name]


def reset_storage_cache() -> None:
    _cache.clear()


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def tmp_cache_path(key: str) -> Path:
    """Cache file per instance function (/tmp) agar langkah berikutnya tidak mengunduh ulang."""
    d = Path(os.environ.get("TMPDIR", "/tmp")) / "jlpt-doc-cache"
    d.mkdir(parents=True, exist_ok=True)
    return d / hashlib.sha1(key.encode()).hexdigest()

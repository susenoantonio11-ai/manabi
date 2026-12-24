"""Papan tulis dan Sensei menjadi satu video untuk diunduh (docs/101).

Halaman Add Material mengirim gambar papan untuk setiap perubahan tulisan, persis seperti yang tampil di layar, beserta letak
Sensei. Di sini gambarnya disusun menurut detiknya, Sensei ditempel di atasnya, dan suaranya disalin apa adanya.

Berkas gambar: 4 byte panjang JSON (big endian), JSON, lalu gambar JPEG berurutan. Isi JSON ada di `Board`."""
import json
import subprocess
from pathlib import Path

import cv2
import numpy as np
from pydantic import BaseModel, Field, ValidationError

from app.worker.audio import AudioError
from app.worker.sensei_video import _frames, probe

FADE = 0.3            # tulisan baru muncul halus selama ini


class Box(BaseModel):
    x: float = Field(ge=-4000, le=4000)
    y: float = Field(ge=-4000, le=4000)
    w: float = Field(gt=0, le=4000)
    h: float = Field(gt=0, le=4000)


class State(BaseModel):
    start: float = Field(ge=0)
    size: int = Field(gt=0, le=20_000_000)


class Board(BaseModel):
    width: int = Field(ge=320, le=2560, multiple_of=2)
    height: int = Field(ge=160, le=2560, multiple_of=2)
    figure: Box           # seluruh bingkai video Sensei, boleh keluar dari papan
    clip: Box             # bagian yang terlihat
    radius: float = Field(default=0, ge=0, le=200)
    states: list[State] = Field(min_length=1, max_length=600)


def read(src: Path) -> tuple[Board, list[bytes]]:
    raw = src.read_bytes()
    n = int.from_bytes(raw[:4], "big")
    try:
        board = Board.model_validate(json.loads(raw[4:4 + n]))
    except (ValueError, ValidationError) as e:
        raise AudioError("Gambar papan tidak bisa dibaca") from e
    out, at = [], 4 + n
    for s in board.states:
        out.append(raw[at:at + s.size])
        at += s.size
    if at != len(raw):
        raise AudioError("Gambar papan tidak lengkap")
    return board, out


def _image(data: bytes, b: Board) -> np.ndarray:
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None or img.shape[:2] != (b.height, b.width):
        raise AudioError("Gambar papan tidak bisa dibaca")
    return img


def _corners(w: int, h: int, r: float) -> np.ndarray:
    """Topeng sudut membulat untuk video yang latarnya tidak dihapus."""
    m = np.zeros((h * 4, w * 4), np.uint8)
    q = int(min(r, w / 2, h / 2) * 4)
    cv2.rectangle(m, (q, 0), (w * 4 - q - 1, h * 4), 255, -1)
    cv2.rectangle(m, (0, q), (w * 4, h * 4 - q - 1), 255, -1)
    for x in (q, w * 4 - q - 1):
        for y in (q, h * 4 - q - 1):
            cv2.circle(m, (x, y), q, 255, -1)
    return cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def build(video: Path, pictures: Path, out: Path, stacked: bool) -> Path:
    b, images = read(pictures)
    info = probe(video)
    W, H, fps = info["width"], info["height"], info["fps"]
    half = H // 2 if stacked else H
    fx, fy, fw, fh = round(b.figure.x), round(b.figure.y), max(2, round(b.figure.w)), max(2, round(b.figure.h))
    # Bagian figur yang terlihat, di koordinat papan
    x0, y0 = max(0, fx, round(b.clip.x)), max(0, fy, round(b.clip.y))
    x1, y1 = min(b.width, fx + fw, round(b.clip.x + b.clip.w)), min(b.height, fy + fh, round(b.clip.y + b.clip.h))
    if x1 <= x0 or y1 <= y0:
        raise AudioError("Letak Sensei di papan tidak terbaca")
    place, inside = np.s_[y0:y1, x0:x1], np.s_[y0 - fy:y1 - fy, x0 - fx:x1 - fx]
    shape = _corners(fw, fh, b.radius)[inside][..., None] if b.radius and not stacked else None

    enc = ["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{b.width}x{b.height}", "-r", f"{fps:.5f}", "-i", "-",
           "-i", str(video), "-map", "0:v", "-map", "1:a:0", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264",
           "-preset", "veryfast", "-crf", "20", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
           "-c:a", "copy", "-movflags", "+faststart", str(out)]
    p = subprocess.Popen(enc, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    size = lambda f: cv2.resize(f, (fw, fh), interpolation=cv2.INTER_AREA if fh < half else cv2.INTER_LINEAR)[inside]  # noqa: E731
    at, before, now = 0, None, _image(images[0], b)
    count = 0
    try:
        for f in _frames(video, W, H, fps):
            t = count / fps
            while at + 1 < len(images) and b.states[at + 1].start <= t + 1e-6:
                at += 1
                before, now = now, _image(images[at], b)
            age = (t - b.states[at].start) / FADE
            if before is not None and age >= 1:
                before = None
            page = now.copy() if before is None else cv2.addWeighted(now, max(0.0, age), before, 1 - max(0.0, age), 0)
            person = size(f[:half]).astype(np.float32)
            if stacked:  # sama dengan video-figure.tsx
                a = np.clip((size(f[half:])[..., 1:2].astype(np.float32) / 255 - 0.03) / 0.94, 0, 1)
            else:
                a = shape
            page[place] = person if a is None else (person * a + page[place] * (1 - a) + 0.5).astype(np.uint8)
            p.stdin.write(page.tobytes())
            count += 1
        p.stdin.close()
        err = p.stderr.read().decode(errors="ignore")
        if p.wait(timeout=600) or not count:
            raise AudioError(f"Video papan gagal dibuat: {err.strip()[-200:]}")
    except BrokenPipeError as e:
        raise AudioError(f"Video papan gagal dibuat: {p.stderr.read().decode(errors='ignore').strip()[-200:]}") from e
    finally:
        if p.poll() is None:
            p.kill()
            p.wait()
        p.stderr.close()
    return out

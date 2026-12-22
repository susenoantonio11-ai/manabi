"""Video avatar (mis. HeyGen) menjadi figur yang berdiri di papan Pembahasan (docs/65).

Latar polos dihapus di sini, sekali saja. Hasilnya MP4 H.264 biasa yang bisa diputar semua browser termasuk Safari:
separuh atas = gambar, separuh bawah = topeng transparansi. Browser menggabungkannya lagi di kanvas WebGL.

Latar dicari dari tepi atas yang menyambung (flood fill), bukan semua piksel putih, jadi kemeja putih di dalam badan
tetap utuh. Video yang latarnya tidak polos tidak dipotong: dikirim apa adanya (keyed=False) dan tampil dalam bingkai.
Modul ini tidak menyentuh database sehingga aman dipakai di AI Worker."""
import json
import logging
import subprocess
from collections.abc import Callable
from fractions import Fraction
from pathlib import Path

import cv2
import numpy as np

from app.worker.audio import AudioError, _run

log = logging.getLogger("manabi.worker.sensei_video")
MAX_HEIGHT = 960      # figur tampil sekitar 380 px, dua kali lipat untuk layar rapat
MAX_WIDTH = 960
MAX_FPS = 30
NEAR = 9              # beda warna (0..255) yang masih dianggap latar
FEATHER = 0.09        # tepi samping badan yang terpotong bingkai dihaluskan selebar ini


def probe(src: Path) -> dict:
    r = _run(["ffprobe", "-v", "error", "-show_entries",
              "format=duration:stream=codec_type,codec_name,width,height,avg_frame_rate:stream_side_data=rotation",
              "-of", "json", str(src)], timeout=120)
    info = json.loads(r.stdout or "{}")
    streams = info.get("streams", [])
    v = next((s for s in streams if s.get("codec_type") == "video" and s.get("width")), None)
    a = next((s for s in streams if s.get("codec_type") == "audio"), None)
    if v is None:
        raise AudioError("File tidak memiliki gambar video")
    if a is None:
        raise AudioError("Video ini tidak bersuara")
    w, h = int(v["width"]), int(v["height"])
    if any(abs(int(d.get("rotation") or 0)) in (90, 270) for d in v.get("side_data_list", [])):
        w, h = h, w
    try:
        fps = float(Fraction(v.get("avg_frame_rate") or "25"))
    except (ValueError, ZeroDivisionError):
        fps = 25.0
    return {"width": w, "height": h, "fps": min(MAX_FPS, fps) if fps > 0 else 25.0,
            "duration": float(info.get("format", {}).get("duration") or 0), "audio": a.get("codec_name")}


def _even(x: float) -> int:
    return max(2, int(x) // 2 * 2)


def _frames(src: Path, w: int, h: int, fps: float):
    """Bingkai BGR berukuran w x h, dibaca satu per satu supaya RAM tetap kecil."""
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-i", str(src), "-an", "-vf", f"fps={fps:.5f},scale={w}:{h}:flags=area",
           "-f", "rawvideo", "-pix_fmt", "bgr24", "-"]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    size = w * h * 3
    try:
        while len(buf := p.stdout.read(size)) == size:
            yield np.frombuffer(buf, np.uint8).reshape(h, w, 3)
    finally:
        p.kill()
        p.stdout.close()
        p.wait()


def _background(dist: np.ndarray) -> np.ndarray:
    """Topeng latar: piksel mirip warna latar yang menyambung ke tepi atas, ditambah celah tertutup yang benar-benar rata."""
    near = (dist <= NEAR).astype(np.uint8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(near, connectivity=4)
    keep = np.zeros(n, bool)
    keep[np.unique(labels[0])] = True
    # Celah tertutup (di dalam headset, antara lengan dan badan) tidak menyambung ke atas. Diukur dari video HeyGen:
    # beda warna rata-rata celah di bawah 4, kemeja putih di atas 5,8 karena punya bayangan.
    for i in np.flatnonzero(stats[:, cv2.CC_STAT_AREA] > dist.size * 0.0004):
        if i and not keep[i] and float(dist[labels == i].mean()) <= 4.5:
            keep[i] = True
    keep[0] = False
    back = keep[labels]
    # Bintik kompresi di latar bukan bagian figur
    n, labels, stats, _ = cv2.connectedComponentsWithStats((~back).astype(np.uint8), connectivity=8)
    small = stats[:, cv2.CC_STAT_AREA] < dist.size * 0.002
    small[0] = False
    return back | small[labels]


def matte(frame: np.ndarray, bg: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """(gambar tanpa sisa warna latar, alpha 0..1). Rambut dan tepi jas dihitung setengah tembus, bukan digunting."""
    dist = np.abs(frame.astype(np.int16) - bg.astype(np.int16)).max(axis=2).astype(np.uint8)
    back = _background(dist).astype(np.uint8)
    alpha = 1.0 - back.astype(np.float32)
    k = np.ones((5, 5), np.uint8)
    ring = (cv2.dilate(back, k) > 0) & (cv2.dilate(1 - back, k) > 0)  # hanya pita tipis di tepi figur, bukan bintik kompresi di latar
    solid = cv2.dilate(dist, np.ones((9, 9), np.uint8)).astype(np.float32)
    alpha[ring] = np.clip((dist[ring] - 2.0) / np.maximum(solid[ring] * 0.9 - 2.0, 6.0), 0, 1)
    out = frame.copy()
    a = np.maximum(alpha[ring], 0.08)[:, None]
    out[ring] = np.clip((frame[ring] - (1 - a) * bg) / a, 0, 255).astype(np.uint8)
    out[alpha <= 0.01] = 0
    return out, alpha


def analyse(src: Path, info: dict) -> dict | None:
    """Warna latar dan kotak figur sepanjang video. None = latar tidak polos."""
    h = 240
    w = _even(info["width"] * h / info["height"])
    colors, flat = [], []
    left, top, right = w, h, 0
    cut_l = cut_r = 0
    n = 0
    step = max(0.2, info["duration"] / 300)
    for f in _frames(src, w, h, 1 / step):
        edge = np.concatenate([f[1:6].reshape(-1, 3), f[: h // 5, 1:5].reshape(-1, 3), f[: h // 5, -5:-1].reshape(-1, 3)])
        c = np.median(edge, axis=0)
        colors.append(c)
        flat.append(float((np.abs(edge - c).max(axis=1) <= NEAR).mean()))
        dist = np.abs(f.astype(np.int16) - c.astype(np.int16)).max(axis=2).astype(np.uint8)
        solid = cv2.morphologyEx((~_background(dist)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        solid[:3] = 0
        ys, xs = np.nonzero(solid)
        n += 1
        if len(xs):
            left, right, top = min(left, xs.min()), max(right, xs.max()), min(top, ys.min())
            cut_l += bool(solid[:, 1].sum() > h * 0.05)
            cut_r += bool(solid[:, -2].sum() > h * 0.05)
    if not n:
        raise AudioError("Gambar video tidak bisa dibaca")
    spread = float(np.ptp(np.array(colors), axis=0).max())
    area = (right - left) * (h - top) / (w * h)
    if np.mean(flat) < 0.95 or spread > 14 or not 0.05 < area:
        return None
    pad = 0.015
    return {"color": np.median(np.array(colors), axis=0), "left": max(0.0, float(left / w - pad)), "right": min(1.0, float((right + 1) / w + pad)),
            "top": max(0.0, float(top / h - pad)), "cut_left": cut_l > n * 0.3, "cut_right": cut_r > n * 0.3}


def convert(src: Path, out: Path, on_progress: Callable[[float], None] | None = None) -> dict:
    """Buat MP4 siap tayang. Mengembalikan ukuran gambar (bukan ukuran berkas), durasi, dan keyed."""
    info = probe(src)
    look = analyse(src, info)
    W, H = info["width"], info["height"]
    x0, x1, y0 = (look["left"], look["right"], look["top"]) if look else (0.0, 1.0, 0.0)
    cw, ch = (x1 - x0) * W, (1 - y0) * H
    s = min(1.0, MAX_HEIGHT / ch, MAX_WIDTH / cw)
    fw, fh = _even(W * s), _even(H * s)
    left, top = int(x0 * fw), int(y0 * fh)
    w, h = _even(min(fw - left, cw * s)), _even(fh - top)
    audio = ["-c:a", "copy"] if info["audio"] == "aac" else ["-c:a", "aac", "-b:a", "128k"]
    size = f"{w}x{h * 2 if look else h}"
    enc = ["ffmpeg", "-v", "error", "-nostdin", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", size, "-r", f"{info['fps']:.5f}",
           "-i", "-", "-i", str(src), "-map", "0:v", "-map", "1:a:0", "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
           "-c:v", "libx264", "-preset", "medium", "-crf", "24", "-g", "50", "-colorspace", "bt709", "-color_primaries", "bt709",
           "-color_trc", "bt709", *audio, "-shortest", "-movflags", "+faststart", str(out)]
    side = np.ones(w, np.float32)
    if look:
        n = max(2, int(w * FEATHER))
        ramp = np.linspace(0, 1, n, dtype=np.float32) ** 1.5
        if look["cut_left"]:
            side[:n] = ramp
        if look["cut_right"]:
            side[-n:] = ramp[::-1]
    p = subprocess.Popen(enc, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    total = max(1.0, info["duration"] * info["fps"])
    count = 0
    try:
        for f in _frames(src, fw, fh, info["fps"]):
            f = f[top:top + h, left:left + w]
            if look:
                rgb, alpha = matte(f, look["color"])
                mask = (alpha * side * 255).astype(np.uint8)
                f = np.concatenate([rgb, cv2.merge([mask, mask, mask])])
            p.stdin.write(f.tobytes())
            count += 1
            if on_progress and count % 50 == 0:
                on_progress(min(1.0, count / total))
        p.stdin.close()
        err = p.stderr.read().decode(errors="ignore")
        if p.wait(timeout=600) or not count:
            raise AudioError(f"Video gagal diproses: {err.strip()[-200:]}")
    except BrokenPipeError as e:
        raise AudioError(f"Video gagal diproses: {p.stderr.read().decode(errors='ignore').strip()[-200:]}") from e
    finally:
        if p.poll() is None:
            p.kill()
            p.wait()
        p.stderr.close()
    return {"width": w, "height": h, "duration": round(probe(out)["duration"], 2), "keyed": bool(look)}


def listen(src: Path, work: Path, engine, language: str, should_stop: Callable[[], bool] | None = None,
           prompt: str | None = None) -> list[dict]:
    """Ucapan video beserta waktunya [{start, end, text}], untuk teks di bawah papan dan pergantian isi papan."""
    from app.worker import audio as au
    wav = work / "audio_16k_mono.wav"
    au.extract_wav(src, wav)
    total = au.wav_duration(wav)
    out: list[dict] = []
    at = 0.0
    while at < total:  # potongan 10 menit, batas lama video juga 10 menit
        end = min(total, at + 600)
        for r in engine.transcribe(au.read_window(wav, at, end), language, should_stop=should_stop, prompt=prompt):
            if r.text.strip():
                out.append({"start": round(at + r.start, 2), "end": round(at + r.end, 2), "text": r.text.strip()})
        at = end
    return out

"""Video dasar untuk membuat video Sensei dari MANABI (docs/82).

Gerak tangan dan badan diambil dari satu rentang video HeyGen yang gesturnya sudah bagus. Bila suaranya lebih panjang,
rentang itu diputar maju lalu mundur bergantian: bingkai di setiap sambungan sama, jadi badannya tidak melompat.

Suara di dalam video dasar = suara baru yang akan diucapkan. HeyGen mencari siapa yang berbicara dan kapan dari suara di
dalam videonya, dan menolak video yang suaranya hening. Suara asli tidak dipakai karena tidak cocok lagi saat gambarnya
diputar mundur, dan jeda bicaranya berbeda dari suara baru."""
import re
import subprocess
from collections.abc import Callable
from pathlib import Path

from app.worker.audio import AudioError
from app.worker.sensei_video import _even, probe

CHUNK = 60            # bingkai yang dibalik sekaligus, seluruhnya ada di RAM
QUIET = -40           # dB. Di bawah ini dianggap tidak ada ucapan
ENC = ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-video_track_timescale", "90000"]


def _ff(args: list[str], timeout: int = 3600) -> None:
    r = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", *args], capture_output=True, timeout=timeout)
    if r.returncode:
        raise AudioError(f"Video dasar gagal disiapkan: {r.stderr.decode(errors='ignore').strip()[-200:]}")


def _count(src: Path) -> int:
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", str(src)],
                       capture_output=True, timeout=300)
    return int(r.stdout.decode().strip().strip(",") or 0)


def loudness(src: Path) -> float:
    """Volume tertinggi dalam dB. Hening = sekitar -91."""
    r = subprocess.run(["ffmpeg", "-v", "info", "-nostdin", "-i", str(src), "-vn", "-af", "volumedetect", "-f", "null", "-"], capture_output=True, timeout=600)
    m = re.search(r"max_volume: (-?[\d.]+) dB", r.stderr.decode(errors="ignore"))
    return float(m[1]) if m else -91.0


def build(src: Path, voice: Path, out: Path, work: Path, start: float, end: float, seconds: float, max_bytes: int,
          on_progress: Callable[[float], None] | None = None) -> dict:
    def tell(p: float) -> None:
        if on_progress:
            on_progress(p)
    if loudness(voice) < QUIET:
        raise AudioError("Suara Sensei terbaca kosong. Buat ulang suaranya, lalu tekan Buat video lagi.")
    info = probe(src)
    w, h, fps = info["width"], info["height"], info["fps"]
    s = min(1.0, 1080 / min(w, h), 1920 / max(w, h))  # batas masukan HeyGen: di bawah 2K
    end = min(end, info["duration"])
    if end - start < 1:
        raise AudioError("Rentang video dasar terlalu pendek")
    take = min(end - start, seconds + 0.5)
    once = work / "maju.mp4"
    _ff(["-ss", f"{start:.3f}", "-t", f"{take:.3f}", "-i", str(src), "-an", "-vf", f"fps={fps:.5f},scale={_even(w * s)}:{_even(h * s)}:flags=lanczos,setsar=1",
         *ENC, "-preset", "veryfast", "-crf", "14", "-g", "30", str(once)])
    tell(0.25)
    n = _count(once)
    if n < 2:
        raise AudioError("Gambar video dasar tidak bisa dibaca")
    order = [once]
    if n / fps < seconds:
        back = []
        starts = list(range(0, n - 1, CHUNK))  # bingkai terakhir tidak diulang dua kali di titik baliknya
        for i, a in enumerate(reversed(starts)):
            part = work / f"mundur-{i:04d}.mp4"
            _ff(["-ss", f"{max(0.0, (a - 0.5) / fps):.5f}", "-i", str(once), "-vf", f"trim=end_frame={min(CHUNK, n - 1 - a)},reverse,setpts=N/FRAME_RATE/TB",
                 "-r", f"{fps:.5f}", *ENC, "-preset", "veryfast", "-crf", "14", "-g", "30", str(part)])
            back.append(part)
            tell(0.25 + 0.3 * (i + 1) / len(starts))
        length = n / fps
        while length < seconds:
            order += back
            length += (n - 1) / fps
            if length < seconds:
                order.append(once)
                length += n / fps
    listing = work / "urutan.txt"
    listing.write_text("".join(f"file '{p.name}'\n" for p in order))
    tell(0.55)
    rate = int(min(10_000_000, max_bytes * 8 * 0.9 / seconds - 160_000))
    _ff(["-f", "concat", "-safe", "0", "-i", str(listing), "-i", str(voice), "-map", "0:v", "-map", "1:a", "-af", "apad", "-t", f"{seconds:.3f}",
         *ENC, "-preset", "fast", "-crf", "18", "-maxrate", str(rate), "-bufsize", str(rate), "-r", f"{fps:.5f}", "-c:a", "aac", "-ar", "48000", "-b:a", "128k",
         "-movflags", "+faststart", str(out)])
    if out.stat().st_size > max_bytes:
        raise AudioError("Video dasar terlalu besar untuk dikirim. Pendekkan naskahnya.")
    tell(1)
    made = probe(out)
    return {"width": made["width"], "height": made["height"], "duration": round(made["duration"], 2)}

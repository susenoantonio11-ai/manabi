"""Video avatar (mis. HeyGen) menjadi figur yang berdiri di papan Pembahasan (docs/65).

Latar polos dihapus di sini, sekali saja. Hasilnya MP4 H.264 biasa yang bisa diputar semua browser termasuk Safari:
separuh atas = gambar, separuh bawah = topeng transparansi. Browser menggabungkannya lagi di kanvas WebGL.

Latar dikenali dari dua petunjuk (docs/73): warnanya sama dengan latar di titik itu (latar boleh bergradasi), dan letaknya
di luar badan menurut pengenal badan PP-HumanSeg. Karena itu kemeja putih di dalam badan tetap utuh, sedangkan putih di
sela lengan, di bawah siku, dan bayangan tipis di belakang badan ikut hilang. Video yang latarnya tidak polos tidak
dipotong: dikirim apa adanya (keyed=False) dan tampil dalam bingkai.

Rekaman HeyGen tegak sering berupa bidang putih yang diapit pita hitam di atas dan bawah (docs/87). Pitanya dipotong dulu,
karena kalau tidak, warna latar terbaca hitam dan bidang putihnya dianggap badan. Latar hitam HeyGen benar-benar nol, jadi
batasnya jauh lebih ketat daripada latar putih: rambut, headset, dan jas gelap tidak ikut terhapus.
Modul ini tidak menyentuh database sehingga aman dipakai di AI Worker."""
import json
import logging
import os
import re
import subprocess
from collections import deque
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher
from fractions import Fraction
from functools import cache
from pathlib import Path

import cv2
import numpy as np

from app.worker.audio import AudioError, _run

log = logging.getLogger("manabi.worker.sensei_video")
MAX_HEIGHT = 960      # figur tampil sekitar 380 px, dua kali lipat untuk layar rapat
MAX_WIDTH = 960
MAX_FPS = 30
NEAR = 9              # beda warna (0..255) yang masih dianggap latar
LOOSE = 48            # di luar badan, warna yang agak menyimpang (bayangan, gradasi, kompresi) tetap latar
DARK = 40             # latar segelap ini diukur ketat, karena rambut dan jas hampir sewarna
DARK_NEAR = 7         # batas latar hitam: riak kompresi di sekitar badan sampai 7, rambut dan jas di atasnya
DARK_FLAT = 3         # celah yang benar-benar kosong, lebih rata daripada sela rambut
LEFT = 0.03           # sisa latar yang masih boleh ada, dibanding luas gambar. Lebih dari ini = tampil dalam bingkai
SPILL_KEY = 60        # latar disebut hijau bila hijaunya menonjol sejauh ini dari warna lain
SPILL_SURE = 0.35     # sejauh apa pun dari tepi, titik yang sebanyak ini warna latarnya bukan bagian figur
SPILL_REACH = 0.03    # sisa warna latar dibersihkan sampai sejauh ini dari tepi figur, dibanding sisi panjang gambar
LOOK = 5              # naikkan setiap cara menghapus latar berubah: video lama dirapikan ulang dari berkas aslinya
MODEL = Path(__file__).parent / "models_onnx/human_segmentation_pphumanseg_2023mar.onnx"
THREADS = max(2, min(4, os.cpu_count() or 2))  # bingkai yang dikerjakan bersamaan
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
            "duration": float(info.get("format", {}).get("duration") or 0), "audio": a.get("codec_name"), "crop": None}


def _even(x: float) -> int:
    return max(2, int(x) // 2 * 2)


def _frames(src: Path, w: int, h: int, fps: float, crop: tuple[int, int, int, int] | None = None):
    """Bingkai BGR berukuran w x h, dibaca satu per satu supaya RAM tetap kecil. crop = (kiri, atas, lebar, tinggi) dari gambar asli."""
    cut = f"crop={crop[2]}:{crop[3]}:{crop[0]}:{crop[1]}:exact=1," if crop else ""
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-i", str(src), "-an", "-vf", f"fps={fps:.5f},{cut}scale={w}:{h}:flags=area",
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


def _bars(lines: np.ndarray, start: np.ndarray) -> int:
    """Berapa baris pertama yang seluruhnya satu warna, sama di semua contoh. lines = [contoh, baris, titik, warna]."""
    plain = np.abs(lines.astype(np.int16) - start).max(axis=(0, 2, 3)) <= 6
    return int(np.argmin(plain)) if not plain.all() else 0


def panel(src: Path, info: dict, samples: int = 12) -> dict:
    """Buang pita polos di tepi rekaman. Hasilnya info dengan ukuran dan potongan yang baru.

    Pita atas dan samping hanya dibuang bila sesudahnya mulai bidang berwarna lain selebar gambar. Kalau warnanya memang latar
    (video berlatar hitam), ruang di atas kepala dibiarkan. Pita bawah juga dibuang bila badannya terpotong lurus di situ."""
    W, H = info["width"], info["height"]
    got = []
    for i in range(samples):
        at = info["duration"] * (i + 0.5) / samples
        r = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-ss", f"{at:.2f}", "-i", str(src), "-frames:v", "1", "-an", "-f", "rawvideo",
                            "-pix_fmt", "bgr24", "-"], capture_output=True, timeout=120)
        if len(r.stdout) == W * H * 3:
            got.append(np.frombuffer(r.stdout, np.uint8).reshape(H, W, 3))
    if len(got) < 3:
        return info
    f = np.stack(got)
    box = [0, 0, W, H]  # kiri, atas, kanan, bawah

    def edge(lines: np.ndarray, share: float) -> int:
        """Tebal pita di awal `lines`, atau 0 bila sesudahnya bukan tepi lurus."""
        color = np.median(lines[:, 0].reshape(-1, 3), axis=0).astype(np.int16)
        n = _bars(lines[:, :, ::4], color)
        if n < 4 or n > lines.shape[1] * 0.45:
            return 0
        # Kompresi mengaburkan beberapa baris terakhir pita, jadi tepinya dicari sampai 24 baris sesudahnya
        after = np.median((np.abs(lines[:, n:n + 24].astype(np.int16) - color).max(axis=3) > 12).mean(axis=2), axis=0) >= share
        return n + int(np.argmax(after)) + 2 if after.any() else 0

    box[1] = edge(f, 0.9)
    box[3] = H - edge(f[:, ::-1], 0.4)
    f = f[:, box[1]:box[3]].transpose(0, 2, 1, 3)
    box[0] = edge(f, 0.9)
    box[2] = W - edge(f[:, ::-1], 0.9)
    if box == [0, 0, W, H]:
        return info
    w, h = _even(box[2] - box[0]), _even(box[3] - box[1])
    log.info("Pita di tepi video dibuang: %sx%s menjadi %sx%s", W, H, w, h)
    return {**info, "width": w, "height": h, "crop": (box[0], box[1], w, h)}


@cache
def _segmenter():
    """PP-HumanSeg (OpenCV Zoo, Apache-2.0, 6 MB, sekitar 20 md per bingkai di CPU). None = tidak bisa dipakai.
    Satu thread per bingkai: beberapa bingkai dikerjakan bersamaan di convert()."""
    try:
        import onnxruntime as ort
        opt = ort.SessionOptions()
        opt.intra_op_num_threads = 1
        return ort.InferenceSession(str(MODEL), opt, providers=["CPUExecutionProvider"])
    except Exception as e:  # noqa: BLE001 - tanpa model, latar tetap dihapus dari warnanya saja
        log.warning("Pengenal badan tidak bisa dipakai: %s", e)
        return None


def _person(frame: np.ndarray) -> np.ndarray | None:
    """Peluang tiap piksel adalah badan orang, 0..1."""
    net = _segmenter()
    if net is None:
        return None
    h, w = frame.shape[:2]
    n = max(h, w)
    y, x = n - h, (n - w) // 2
    square = np.full((n, n, 3), 255, np.uint8)
    square[y:, x:x + w] = frame
    small = cv2.resize(square, (192, 192), interpolation=cv2.INTER_AREA)[:, :, ::-1].astype(np.float32) / 127.5 - 1
    p = net.run(None, {net.get_inputs()[0].name: small.transpose(2, 0, 1)[None]})[0][0][1]
    return cv2.resize(p, (n, n), interpolation=cv2.INTER_LINEAR)[y:, x:x + w]


def _terms(h: int, w: int) -> np.ndarray:
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    x, y = (x + 0.5) / w, (y + 0.5) / h
    return np.stack([np.ones_like(x), x, y, x * x, x * y, y * y], axis=-1)


def _surface(coef: np.ndarray, h: int, w: int) -> np.ndarray:
    """Warna latar di setiap titik. Latar foto jarang benar-benar rata: sudutnya biasanya sedikit lebih gelap."""
    return np.clip(_terms(h, w) @ coef, 0, 255).astype(np.float32)


def _top(x: np.ndarray) -> np.ndarray:
    """Nilai terbesar dari tiga warna di tiap piksel. Sama dengan x.max(axis=2), sepuluh kali lebih cepat."""
    b, g, r = cv2.split(x)
    return cv2.max(cv2.max(b, g), r)


def _distance(frame: np.ndarray, bg: np.ndarray) -> np.ndarray:
    return cv2.convertScaleAbs(_top(cv2.absdiff(frame if frame.dtype == np.float32 else frame.astype(np.float32), bg)))


def _dark(bg: np.ndarray) -> bool:
    return float(bg.mean()) < DARK


def _background(dist: np.ndarray, person: np.ndarray | None = None, dark: bool = False) -> np.ndarray:
    """Topeng latar dari beda warna terhadap latar dan peluang badan."""
    if dark:
        return _black(dist)
    near = dist <= NEAR
    if person is not None:
        reach = max(3, round(max(dist.shape) * 0.012)) | 1
        outside = cv2.dilate(person, np.ones((reach, reach), np.uint8)) < 0.1
        near |= outside & (dist <= LOOSE)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(near.astype(np.uint8), connectivity=4)
    keep = np.zeros(n, bool)
    keep[np.unique(labels[0])] = True
    open_ = keep.copy()
    open_[0] = False
    # Bagian yang tidak menyambung ke atas: celah di headset, sela mikrofon dan pipi, sela lengan, sudut di bawah siku.
    # Diukur dari video HeyGen: beda warna rata-rata celah di bawah 4, kemeja putih di atas 5,8 karena punya bayangan.
    # Kemeja yang terlalu terang bisa serata latar. Bedanya, kemeja dan kerah letaknya di tengah badan, celah selalu di tepinya.
    inner = cv2.erode(person, np.ones((2 * reach + 1, 2 * reach + 1), np.uint8)) > 0.9 if person is not None else None
    for i in np.flatnonzero(stats[:, cv2.CC_STAT_AREA] > dist.size * (0.0004 if person is None else 0.00006)):
        if not i or keep[i]:
            continue
        x, y, w, h, _ = stats[i]
        part = labels[y:y + h, x:x + w] == i
        flat = float(dist[y:y + h, x:x + w][part].mean()) <= 4.5
        if person is None:
            keep[i] = flat
        else:
            deep = float(inner[y:y + h, x:x + w][part].mean())
            keep[i] = (flat and deep < 0.5) or float(person[y:y + h, x:x + w][part].mean()) < 0.5
    keep[0] = False
    back = keep[labels]
    if person is not None:  # kerah putih bisa menyambung ke latar di atas bahu: yang letaknya di dalam badan dikembalikan
        core = open_[labels] & (cv2.erode(person, np.ones((reach, reach), np.uint8)) > 0.9)
        _, parts, info, _ = cv2.connectedComponentsWithStats(core.astype(np.uint8), connectivity=4)
        real = info[:, cv2.CC_STAT_AREA] > dist.size * 0.0002
        real[0] = False
        back &= ~real[parts]
    # Bintik kompresi di latar bukan bagian figur
    n, labels, stats, _ = cv2.connectedComponentsWithStats((~back).astype(np.uint8), connectivity=8)
    small = stats[:, cv2.CC_STAT_AREA] < dist.size * 0.002
    small[0] = False
    return back | small[labels]


def _black(dist: np.ndarray) -> np.ndarray:
    """Topeng latar hitam. Nilainya nol, sedangkan rambut dan kain gelap hampir selalu sedikit di atasnya, jadi garis tepi figur
    terbaca langsung. Titik nol di dalam rambut tidak dihapus karena tertutup helai di sekelilingnya."""
    wide = max(3, round(max(dist.shape) * 0.006)) | 1
    round_ = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (wide, wide))
    solid = (dist > DARK_NEAR).astype(np.uint8)
    # Titik tepi yang lebih gelap dari batas ditutup oleh helai di sampingnya, tanpa menebalkan garis luar figur
    solid = cv2.morphologyEx(solid, cv2.MORPH_CLOSE, round_)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(1 - solid, connectivity=4)
    keep = np.zeros(n, bool)
    keep[np.unique(np.concatenate([labels[0], labels[: len(labels) // 2, 0], labels[: len(labels) // 2, -1]]))] = True
    keep[0] = False
    back = keep[labels]
    # Celah headset dan mikrofon tertutup di semua sisi. Hitamnya rata, dan hanya dipisahkan bando atau gagang tipis dari latar
    # (diukur 3 sampai 12 piksel di tinggi 960). Hitam pekat di rambut, mulut, dan lengan jas letaknya jauh di dalam (di atas 26).
    flat = cv2.morphologyEx((dist <= DARK_FLAT).astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)))
    n, labels, stats, _ = cv2.connectedComponentsWithStats(flat, connectivity=4)
    thin = cv2.distanceTransform((~back).astype(np.uint8), cv2.DIST_L2, 3) <= max(dist.shape) * 0.015
    gap = (stats[:, cv2.CC_STAT_AREA] > dist.size * 0.00006) & (np.bincount(labels[thin], minlength=n) > 0)
    gap[0] = False
    hole = cv2.dilate(gap[labels].astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
    back |= hole & (dist <= DARK_NEAR)
    n, labels, stats, _ = cv2.connectedComponentsWithStats((~back).astype(np.uint8), connectivity=8)
    small = stats[:, cv2.CC_STAT_AREA] < dist.size * 0.002
    small[0] = False
    return back | small[labels]


def _shadow(frame: np.ndarray, bg: np.ndarray, dist: np.ndarray, back: np.ndarray, person: np.ndarray) -> np.ndarray:
    """Tambahkan bayangan lembut yang menempel di badan ke latar: warnanya sama dengan latar hanya lebih gelap, tanpa garis
    tepi, dan letaknya di luar atau tepat di batas badan. Kain kemeja tidak ikut karena letaknya di dalam badan."""
    reach = max(3, round(max(dist.shape) * 0.012)) | 1
    border = cv2.erode(person, np.ones((reach, reach), np.uint8)) < 0.5
    darker = cv2.split(cv2.subtract(bg, frame, dtype=cv2.CV_32F))
    tint = cv2.max(cv2.max(*darker[:2]), darker[2]) - cv2.min(cv2.min(*darker[:2]), darker[2])
    gray = cv2.GaussianBlur(cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY), (3, 3), 0)
    slope = cv2.magnitude(cv2.Sobel(gray, cv2.CV_32F, 1, 0, scale=0.125), cv2.Sobel(gray, cv2.CV_32F, 0, 1, scale=0.125))
    soft = border & (dist <= LOOSE) & (tint <= 8) & (slope <= 5)
    n, labels = cv2.connectedComponents((soft | back).astype(np.uint8), connectivity=4)
    joined = np.zeros(n, bool)
    joined[labels[back]] = True
    grown = soft & joined[labels] & ~back
    # Dua piksel terakhir sebelum badan sudah curam karena tercampur warna badan, tetapi masih terang
    rim = (cv2.dilate(grown.astype(np.uint8), np.ones((5, 5), np.uint8)) > 0) & border & (dist <= LOOSE * 1.6) & (tint <= 16)
    return back | grown | rim


def _behind(frame: np.ndarray, bg: np.ndarray, back: np.ndarray) -> np.ndarray:
    """Warna latar tepat di samping badan. Berbeda dari warna latar umum bila di situ ada bayangan."""
    h, wide = back.shape
    half = (max(1, wide // 2), max(1, h // 2))  # warnanya berubah halus, jadi cukup dihitung di setengah ukuran
    b = back.astype(np.float32)
    w = cv2.GaussianBlur(cv2.resize(b, half, interpolation=cv2.INTER_AREA), (0, 0), 2)
    near = cv2.GaussianBlur(cv2.resize(cv2.multiply(frame, cv2.merge([b, b, b]), dtype=cv2.CV_32F), half, interpolation=cv2.INTER_AREA), (0, 0), 2)
    k = cv2.max(w, 1e-3)
    near = cv2.resize(cv2.divide(near, cv2.merge([k, k, k])), (wide, h), interpolation=cv2.INTER_LINEAR)
    w = cv2.resize(w, (wide, h), interpolation=cv2.INTER_LINEAR)
    use = ((_top(cv2.absdiff(near, bg)) > NEAR) & (w > 0.02)).astype(np.uint8)
    out = bg.copy()
    cv2.copyTo(near, use, out)
    return out


def matte(frame: np.ndarray, bg: np.ndarray, person: np.ndarray | None = None) -> tuple[np.ndarray, np.ndarray]:
    """(gambar tanpa sisa warna latar, alpha 0..1). Rambut dan tepi jas dihitung setengah tembus, bukan digunting."""
    bg = np.asarray(bg, np.float32)
    if bg.shape != frame.shape:
        bg = np.broadcast_to(bg, frame.shape).copy()
    dist = _distance(frame, bg)
    dark = _dark(bg)
    back = _background(dist, person, dark)
    if person is not None and not dark:  # di latar hitam tidak ada bayangan
        back = _shadow(frame, bg, dist, back, person)
        bg = _behind(frame, bg, back)
        dist = _distance(frame, bg)
    back = back.astype(np.uint8)
    alpha = 1.0 - back.astype(np.float32)
    k = np.ones((5, 5), np.uint8)
    ring = (cv2.dilate(back, k) > 0) & (cv2.dilate(1 - back, k) > 0)  # hanya pita tipis di tepi figur, bukan bintik kompresi di latar
    solid = cv2.dilate(dist, np.ones((9, 9), np.uint8)).astype(np.float32)
    alpha[ring] = np.clip((dist[ring] - 2.0) / np.maximum(solid[ring] * 0.9 - 2.0, 6.0), 0, 1)
    out = frame.copy()
    a = np.maximum(alpha[ring], 0.08)[:, None]
    out[ring] = np.clip((frame[ring] - (1 - a) * bg[ring]) / a, 0, 255).astype(np.uint8)
    if not dark:
        out, alpha = _spill(frame, bg, back, out, alpha)
    out[alpha <= 0.01] = 0
    return out, alpha


def _spill(frame: np.ndarray, bg: np.ndarray, back: np.ndarray, out: np.ndarray, alpha: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Sisa warna latar hijau di tepi figur (docs/222). Tangan yang bergerak cepat terekam buram, jadi warnanya
    tercampur latar jauh lebih lebar daripada pita tepi biasa. Di latar berwarna, banyaknya latar di satu titik terbaca dari
    kelebihan warna itu: kulit, jas, kemeja, dan rambut tidak punya kelebihan hijau. Latar putih atau abu tidak diubah."""
    tone = bg.reshape(-1, 3).mean(axis=0)
    lead = int(np.argmax(tone))
    rest = [i for i in range(3) if i != lead]
    key = float(tone[lead] - max(tone[rest[0]], tone[rest[1]]))
    if key < SPILL_KEY or lead != 1:  # hanya hijau: di latar biru, jas biru tua punya kelebihan warna yang sama
        return out, alpha
    f = frame.astype(np.float32)
    over = f[..., lead] - cv2.max(f[..., rest[0]], f[..., rest[1]])
    part = np.clip(over / np.maximum(bg[..., lead] - cv2.max(bg[..., rest[0]], bg[..., rest[1]]), 1.0), 0, 1)
    reach = max(5, round(max(frame.shape[:2]) * SPILL_REACH)) | 1
    near = cv2.dilate(back, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (reach, reach))) > 0
    # Celah yang tertutup tangan dan badan tidak menyambung ke latar, tetapi warnanya hampir murni warna latar
    out = out.copy()
    tint = (alpha > 0.01) & (over > 0)  # pantulan latar di jas dan tangan: warnanya dinetralkan, bentuknya tetap
    out[..., lead][tint] = cv2.max(out[..., rest[0]], out[..., rest[1]])[tint]
    band = (alpha > 0.01) & (part > 0.04) & (near | (part > SPILL_SURE))
    if not band.any():
        return out, alpha
    t = np.minimum(part[band] * 1.1, 1.0)[:, None]  # riak kompresi di latar tidak dihitung sebagai figur
    a = 1.0 - t
    clean = np.clip((f[band] - t * bg[band]) / np.maximum(a, 0.08), 0, 255)
    # Yang tersisa sesudah latar dikurangi tidak boleh masih lebih hijau daripada warna lainnya
    top = np.maximum(clean[:, rest[0]], clean[:, rest[1]])
    clean[:, lead] = np.minimum(clean[:, lead], top)
    out[band] = clean.astype(np.uint8)
    alpha = alpha.copy()
    alpha[band] = np.minimum(alpha[band], a[:, 0])
    return out, alpha


def _trusted(frames: list[np.ndarray], people: list[np.ndarray | None], colors: np.ndarray) -> bool:
    """Pengenal badan dipakai hanya bila hasilnya masuk akal: yang pasti bukan latar (jas, rambut, kulit) ikut terkenali."""
    cover, size = [], []
    for f, p, c in zip(frames, people, colors, strict=True):
        if p is None:
            return False
        sure = np.abs(f.astype(np.int16) - c.astype(np.int16)).max(axis=2) > 70
        cover.append(float((p[sure] > 0.5).mean()) if sure.sum() > sure.size * 0.03 else 0.0)
        size.append(float((p > 0.5).mean()))
    return float(np.median(cover)) >= 0.85 and 0.05 <= float(np.median(size)) <= 0.92


def _edge(f: np.ndarray) -> np.ndarray:
    h = f.shape[0]
    return np.concatenate([f[1:6].reshape(-1, 3), f[: h // 5, 1:5].reshape(-1, 3), f[: h // 5, -5:-1].reshape(-1, 3)])


def _color(f: np.ndarray, p: np.ndarray | None) -> np.ndarray:
    """Warna latar satu bingkai: warna di luar badan. Hanya bila badannya tidak terkenali, dilihat dari tepi atas."""
    if p is not None:
        out = cv2.dilate(p, np.ones((9, 9), np.uint8)) < 0.05
        if 0.1 < out.mean() < 0.95:
            return np.median(f[out], axis=0)
    return np.median(_edge(f), axis=0)


def _fit(frames: list[np.ndarray], people: list[np.ndarray | None], color: np.ndarray) -> np.ndarray:
    """Koefisien warna latar. Dipelajari dari piksel di luar badan, atau satu warna rata bila badannya tidak terkenali."""
    flat = np.zeros((6, 3))
    flat[0] = color
    h, w = frames[0].shape[:2]
    terms = _terms(h, w)
    xs, ys = [], []
    for f, p in zip(frames[:: max(1, len(frames) // 40)], people[:: max(1, len(frames) // 40)], strict=True):
        if p is None:
            return flat
        ok = (cv2.dilate(p, np.ones((7, 7), np.uint8)) < 0.05) & (np.abs(f - color).max(axis=2) <= LOOSE)
        ok[:1] = ok[-1:] = ok[:, :1] = ok[:, -1:] = False
        xs.append(terms[ok][::7])
        ys.append(f[ok][::7].astype(np.float64))
    x, y = np.concatenate(xs), np.concatenate(ys)
    if len(x) < 2000:
        return flat
    coef = flat
    for _ in range(3):  # bayangan di dekat badan tidak ikut menarik warna latar
        good = np.abs(x @ coef - y).max(axis=1) <= (LOOSE if coef is flat else 8)
        if good.sum() < 1000:
            return flat
        g = x[good].astype(np.float64)
        coef = np.linalg.solve(g.T @ g + np.diag([1e-6, *[len(g) * 1e-4] * 5]), g.T @ y[good])
    # Di belakang badan tidak ada contoh, jadi hasil yang melenceng jauh dari warna tepi tidak dipercaya
    return coef if np.abs(_surface(coef, 24, 24) - color).max() <= LOOSE else flat


def analyse(src: Path, info: dict) -> dict | None:
    """Warna latar dan kotak figur sepanjang video. None = latar tidak polos."""
    h = 240
    w = _even(info["width"] * h / info["height"])
    step = max(0.2, info["duration"] / 300)
    frames = [f.copy() for f in _frames(src, w, h, 1 / step, info["crop"])]
    if not frames:
        raise AudioError("Gambar video tidak bisa dibaca")
    people = [_person(f) for f in frames]
    colors = np.array([_color(f, p) for f, p in zip(frames, people, strict=True)])
    if not _trusted(frames, people, colors):
        people = [None] * len(frames)
    coef = _fit(frames, people, np.median(colors, axis=0))
    bg = _surface(coef, h, w)
    dark = _dark(bg)
    flat, extra = [], []
    left, top, right = w, h, 0
    cut_l = cut_r = 0
    for f, p in zip(frames, people, strict=True):
        dist = _distance(f, bg)
        # Seberapa polos latarnya: di semua titik di luar badan, atau di tepi atas bila badannya tidak terkenali
        spot = dist[cv2.dilate(p, np.ones((7, 7), np.uint8)) < 0.05] if p is not None else _edge(np.dstack([dist] * 3))[:, 0]
        flat.append(float((spot <= (2 * NEAR if p is not None else NEAR)).mean()) if len(spot) else 0.0)
        figure = ~_background(dist, p, dark)
        if p is not None:  # yang tersisa jauh di luar badan adalah latar yang gagal dihapus
            extra.append(float((figure & (cv2.dilate(p, np.ones((25, 25), np.uint8)) < 0.1)).mean()))
        solid = cv2.morphologyEx(figure.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
        solid[:3] = 0
        ys, xs = np.nonzero(solid)
        if len(xs):
            left, right, top = min(left, xs.min()), max(right, xs.max()), min(top, ys.min())
            cut_l += bool(solid[:, 1].sum() > h * 0.05)
            cut_r += bool(solid[:, -2].sum() > h * 0.05)
    spread = float(np.ptp(colors, axis=0).max())
    area = (right - left) * (h - top) / (w * h)
    if extra and np.median(extra) > LEFT:
        log.warning("Latar tidak bisa dihapus bersih, tersisa %.1f%%", 100 * np.median(extra))
        return None
    if np.mean(flat) < (0.9 if people[0] is not None else 0.95) or spread > 14 or not 0.05 < area:
        return None
    pad, n = 0.015, len(frames)
    return {"coef": coef, "person": people[0] is not None, "left": max(0.0, float(left / w - pad)), "right": min(1.0, float((right + 1) / w + pad)),
            "top": max(0.0, float(top / h - pad)), "cut_left": cut_l > n * 0.3, "cut_right": cut_r > n * 0.3}


def _ordered(job: Callable, items):
    """Kerjakan beberapa bingkai bersamaan, hasilnya tetap berurutan. Hitungannya di OpenCV dan NumPy, jadi thread cukup."""
    n = THREADS
    with ThreadPoolExecutor(n) as pool:
        waiting: deque = deque()
        try:
            for x in items:
                waiting.append(pool.submit(job, x))
                if len(waiting) > n * 2:  # RAM tetap kecil
                    yield waiting.popleft().result()
            while waiting:
                yield waiting.popleft().result()
        finally:
            for w in waiting:
                w.cancel()


def convert(src: Path, out: Path, on_progress: Callable[[float], None] | None = None) -> dict:
    """Buat MP4 siap tayang. Mengembalikan ukuran gambar (bukan ukuran berkas), durasi, dan keyed."""
    info = panel(src, probe(src))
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
           "-c:v", "libx264", "-preset", "faster", "-crf", "23", "-g", "50", "-colorspace", "bt709", "-color_primaries", "bt709",
           "-color_trc", "bt709", *audio, "-shortest", "-movflags", "+faststart", str(out)]
    side = np.ones(w, np.float32)
    if look:
        bg = _surface(look["coef"], fh, fw)
        n = max(2, int(w * FEATHER))
        ramp = np.linspace(0, 1, n, dtype=np.float32) ** 1.5
        if look["cut_left"]:
            side[:n] = ramp
        if look["cut_right"]:
            side[-n:] = ramp[::-1]
    p = subprocess.Popen(enc, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    total = max(1.0, info["duration"] * info["fps"])
    count = 0
    box = np.s_[top:top + h, left:left + w]
    back = bg[box].copy() if look else None

    def cut(f: np.ndarray) -> np.ndarray:
        person = _person(f)[box].copy() if look["person"] else None  # dari bingkai utuh, supaya kepala dan lengannya lengkap
        rgb, alpha = matte(f[box].copy(), back, person)
        mask = (alpha * side * 255).astype(np.uint8)
        return np.concatenate([rgb, cv2.merge([mask, mask, mask])])

    try:
        for f in _ordered(cut if look else lambda f: f[box], _frames(src, fw, fh, info["fps"], info["crop"])):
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


def picture(src: Path, out: Path) -> Path:
    """Ambil kembali gambarnya saja (separuh atas) dari hasil lama, untuk video yang rekaman aslinya sudah dihapus. Latar yang
    dulu tertinggal masih ada di situ, jadi bisa dihapus lagi seperti rekaman biasa (docs/87)."""
    _run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-i", str(src), "-vf", "crop=iw:ih/2:0:0", "-c:v", "libx264", "-preset", "veryfast", "-crf", "12",
          "-pix_fmt", "yuv420p", "-c:a", "copy", str(out)], timeout=1800)
    return out


def plain(src: Path, out: Path) -> Path:
    """Berkas papan (gambar di atas, topeng di bawah) menjadi video biasa berlatar putih untuk diunduh (docs/99)."""
    info = probe(src)
    size = f"{info['width']}x{info['height'] // 2}:r={info['fps']:.5f}"
    graph = (f"[0:v]split[a][b];[a]crop=iw:ih/2:0:0,format=gbrp[c];[b]crop=iw:ih/2:0:ih/2,format=gray[m];[c][m]alphamerge[f];"
             f"color=white:s={size}[w];[w][f]overlay=shortest=1:format=gbrp,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]")
    _run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-i", str(src), "-filter_complex", graph, "-map", "[v]", "-map", "0:a:0",
          "-c:v", "libx264", "-preset", "faster", "-crf", "18", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
          "-c:a", "copy", "-movflags", "+faststart", str(out)], timeout=800)
    return out


def _whole(wav: Path, total: float, engine, language: str, should_stop, prompt: str | None) -> list[dict]:
    """Video satu bahasa: didengar sekaligus supaya konteks kalimatnya utuh."""
    from app.worker import audio as au
    out: list[dict] = []
    at = 0.0
    while at < total:  # potongan 10 menit, batas lama video juga 10 menit
        end = min(total, at + 600)
        for r in engine.transcribe(au.read_window(wav, at, end), language, should_stop=should_stop, prompt=prompt):
            if r.text.strip():
                out.append({"start": round(at + r.start, 2), "end": round(at + r.end, 2), "text": r.text.strip()})
        at = end
    return out


KANA = re.compile(r"[ぁ-ゖァ-ヺ一-鿿々]")
LISTEN_RATE = 16000
PROBE, HOP = 1.5, 1.2  # detik yang dinilai bahasanya, dan jaraknya
DOUBT = 0.72           # kata yang diragukan mesin: mungkin kata Jepang di tengah kalimat Indonesia


def _seams(audio: np.ndarray, engine, base: str) -> list[tuple[int, int, dict[str, float]]]:
    """Potong satu ucapan di tempat bahasanya berganti. [(awal, akhir, peluang bahasa)]."""
    n = len(audio)
    if n < 3 * LISTEN_RATE:
        return [(0, n, engine.detect_language(audio, short=True).probs)]
    marks = []
    for at in np.arange(0, n / LISTEN_RATE - PROBE * 0.6, HOP):
        p = engine.detect_language(audio[int(at * LISTEN_RATE):int((at + PROBE) * LISTEN_RATE)], short=True).probs
        lang = max(("ja", base), key=lambda k: p.get(k, 0))
        if p.get(lang, 0) >= 0.6:
            marks.append((at + PROBE / 2, lang))
    cuts, hop = [0], LISTEN_RATE // 50
    level = np.sqrt(np.convolve(audio ** 2, np.ones(hop * 3) / (hop * 3), mode="same"))
    for (a, x), (b, y) in zip(marks, marks[1:], strict=False):
        if x != y:  # titik paling hening di antara dua penilaian yang berbeda
            lo, hi = int(max(0, a - 0.2) * LISTEN_RATE), int((b + 0.2) * LISTEN_RATE)
            cut = lo + int(np.argmin(level[lo:hi:hop])) * hop
            if cut - cuts[-1] > 0.4 * LISTEN_RATE and n - cut > 0.4 * LISTEN_RATE:
                cuts.append(cut)
    return [(a, b, engine.detect_language(audio[a:b], short=True).probs) for a, b in zip(cuts, [*cuts[1:], n], strict=True)]


def _inserts(audio: np.ndarray, segment, engine, base: str, prompt: str | None, terms: list[str]) -> str:
    """Kata Jepang di tengah kalimat bahasa pengantar. Mesin menulisnya ngawur ("temui deska"), jadi kata yang diragukan
    didengar lagi sebagai bahasa Jepang dan hanya diganti bila bunyinya memang Jepang."""
    words, out, i = segment.words, [], 0
    if not words:
        return segment.text
    while i < len(words):
        if words[i][3] >= DOUBT:
            out.append(words[i][0])
            i += 1
            continue
        a = b = i
        while a > 0 and words[a - 1][3] < 0.9 and len(out) and words[a][1] - words[a - 1][2] < 0.3:
            a -= 1
        while b + 1 < len(words) and words[b + 1][3] < 0.9 and words[b + 1][1] - words[b][2] < 0.3:
            b += 1
        t0, t1 = max(0.0, words[a][1] - 0.12), words[b][2] + 0.12
        part = audio[int(t0 * LISTEN_RATE):int(t1 * LISTEN_RATE)]
        found = None
        said = "".join(w[0] for w in words[a:b + 1])
        if t1 - t0 >= 0.5 and not any(t in said for t in terms):  # pola pelajaran yang sudah tertulis benar tidak diganti
            p = engine.detect_language(part, short=True).probs
            if p.get("ja", 0) >= 0.4 and p.get("ja", 0) > p.get(base, 0):
                got = list(engine.transcribe(part, "ja", prompt=prompt))
                text = "".join(r.text for r in got).strip(" 。.、？?！!")
                if KANA.search(text) and min(r.avg_logprob for r in got) > -1.0:
                    # Pola pelajaran sering hanya terdengar sebagian ("もいいですか"), ejaannya mengikuti materi
                    ends = [t[k:] for t in terms for k in range(len(t) - 2)]
                    near = max(ends, key=lambda t: SequenceMatcher(None, t, text).ratio(), default="")
                    found = near if near and SequenceMatcher(None, near, text).ratio() >= 0.9 else text
        if found:
            del out[len(out) - (i - a):]
            tail = re.search(r"[.,!?]*$", words[b][0]).group()
            out.append(f" 「{found}」{tail}")
        else:
            out += [w[0] for w in words[i:b + 1]]
        i = b + 1
    return "".join(out).strip()


PACK, GAP = 26.0, 0.8  # detik: isi satu jendela dengar, dan jeda hening di antara ucapan


def _together(audio: np.ndarray, spans: list[tuple[int, int]], engine, lang: str, should_stop, prompt: str | None) -> dict[int, list]:
    """Dengar beberapa ucapan sebahasa dalam satu jendela, lalu kembalikan ke ucapan asalnya {nomor: [segmen]}.

    Whisper selalu menghitung jendela 30 detik, jadi 30 ucapan pendek yang didengar satu per satu memakan waktu yang sama
    dengan 30 jendela penuh (docs/77). Ucapan yang tidak kembali utuh tidak dimasukkan, supaya didengar lagi sendiri."""
    from dataclasses import replace
    gap = np.zeros(int(GAP * LISTEN_RATE), audio.dtype)
    parts, starts, at = [], [], 0
    for a, b in spans:
        starts.append(at / LISTEN_RATE)
        parts += [audio[a:b], gap]
        at += b - a + len(gap)
    got: dict[int, list] = {i: [] for i in range(len(spans))}
    lost: set[int] = set()
    for r in engine.transcribe(np.concatenate(parts), lang, should_stop=should_stop, prompt=prompt):
        owner: dict[int, list] = {}
        for w in r.words:
            mid = (w[1] + w[2]) / 2
            owner.setdefault(max(0, sum(s <= mid for s in starts) - 1), []).append(w)
        if not owner:
            lost.add(max(0, sum(s <= r.start for s in starts) - 1))
        for i, words in owner.items():
            z, long = starts[i], (spans[i][1] - spans[i][0]) / LISTEN_RATE
            words = [(w, min(max(0.0, x - z), long), min(max(0.0, y - z), long), p) for w, x, y, p in words]
            got[i].append(replace(r, start=words[0][1], end=words[-1][2], text="".join(w[0] for w in words).strip(), words=words))
    return {i: v for i, v in got.items() if i not in lost and any(r.text for r in v) and min(r.avg_logprob for r in v) > -0.8}


def _packs(pieces: list[tuple]) -> list[list[int]]:
    """Nomor ucapan yang didengar bersama: bahasanya sama dan pasti, urut, dan muat dalam satu jendela."""
    out: list[list[int]] = []
    for lang in dict.fromkeys(p[2] for p in pieces if p[2]):
        size = PACK + 1
        for i, (a, b, z, _) in enumerate(pieces):
            if z != lang:
                continue
            long = (b - a) / LISTEN_RATE + 0.1 + GAP
            if size + long > PACK:
                out.append([])
                size = 0.0
            out[-1].append(i)
            size += long
    return [p for p in out if len(p) > 1]


def listen(src: Path, work: Path, engine, language: str, should_stop: Callable[[], bool] | None = None,
           prompt: str | None = None, prompts: dict[str, str] | None = None, terms: list[str] | None = None,
           on_progress: Callable[[float], None] | None = None) -> list[dict]:
    """Ucapan video beserta waktunya [{start, end, text}], untuk teks di papan dan pergantian isi papan.

    Sensei memakai bahasa pengantar (Indonesia atau Inggris) dan bahasa Jepang dalam satu video (user 2026-12-23). Pengenal
    suara yang dikunci ke satu bahasa membuang atau menerjemahkan bahasa yang lain, jadi tiap ucapan dinilai bahasanya
    dahulu, dipotong di tempat bahasanya berganti, lalu ditulis dalam bahasa aslinya."""
    from app.worker import audio as au
    wav = work / "audio_16k_mono.wav"
    au.extract_wav(src, wav)
    total = au.wav_duration(wav)
    prompts = {**({language: prompt} if prompt else {}), **(prompts or {})}
    base = "en" if language == "en" else "id"
    audio = au.read_window(wav, 0, total)
    spoken = engine.speech(audio)
    pieces = []  # (awal, akhir, bahasa atau None bila ragu, ucapan ke-)
    for k, (a, b) in enumerate(spoken):
        if on_progress:
            on_progress(0.4 * a / len(audio))
        if should_stop and should_stop():
            return []
        for x, y, p in _seams(audio[a:b], engine, base):
            lang = max(("ja", base), key=lambda z: p.get(z, 0))
            pieces.append((a + x, a + y, lang if p.get(lang, 0) >= 0.6 else None, k))
    size = {z: sum(y - x for x, y, lang, _ in pieces if lang == z) for z in ("ja", base)}
    if not pieces or min(size.values()) < 0.02 * sum(size.values()):
        one = max(size, key=size.get) if pieces else language
        return _whole(wav, total, engine, one, should_stop, prompts.get(one))
    out: list[dict] = []
    last = -1
    edge = LISTEN_RATE // 20
    pieces = [(max(0, a - edge), min(len(audio), b + edge), lang, k) for a, b, lang, k in pieces]
    ready: dict[int, list] = {}
    packs = _packs(pieces)
    for n, pack in enumerate(packs):
        if should_stop and should_stop():
            return []
        if on_progress:
            on_progress(0.4 + 0.4 * n / len(packs))
        lang = pieces[pack[0]][2]
        found = _together(audio, [pieces[i][:2] for i in pack], engine, lang, should_stop, prompts.get(lang))
        ready.update({pack[i]: v for i, v in found.items()})
    for i, (a, b, lang, k) in enumerate(pieces):
        if should_stop and should_stop():
            return []
        if on_progress:
            on_progress(0.8 + 0.2 * a / len(audio))
        tries = [(lang, ready[i])] if i in ready else [(z, list(engine.transcribe(audio[a:b], z, should_stop=should_stop, prompt=prompts.get(z)))) for z in ([lang] if lang else [base, "ja"])]
        tries = [t for t in tries if any(r.text.strip() for r in t[1])]
        if not tries:
            continue
        lang, heard = max(tries, key=lambda t: float(np.mean([r.avg_logprob for r in t[1]])))
        for r in heard:
            text = r.text.strip()
            if not text:
                continue
            if lang == "ja":
                text = text.replace("?", "？").replace("!", "！")
            else:
                text = _inserts(audio[a:b], r, engine, base, prompts.get("ja"), terms or [])
            row = {"start": round(a / LISTEN_RATE + r.start, 2), "end": round(a / LISTEN_RATE + r.end, 2), "text": text}
            if out and k == last and row["start"] - out[-1]["end"] < 0.35 and not re.search(r"[.!?。！？]$", out[-1]["text"]):
                out[-1] = {**out[-1], "end": row["end"], "text": f"{out[-1]['text']} {text}"}  # satu kalimat dua bahasa tetap satu baris
            else:
                out.append(row)
            last = k
    return out


# ------------------------------------------------------------------ perbaikan kalimat (docs/70)

RATE = 44100
NEARBY = 0.5          # batas kalimat digeser ke jeda napas terdekat sejauh ini, supaya kata di sebelahnya tidak terpotong
TAIL = 0.2            # jeda setelah suara pengganti


def _pcm(src: Path) -> np.ndarray:
    r = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(src), "-vn", "-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"],
                       capture_output=True, timeout=600)
    if r.returncode or not r.stdout:
        raise AudioError("Suara tidak bisa dibaca")
    return np.frombuffer(r.stdout[:len(r.stdout) // 2 * 2], np.int16)


def _rms(a: np.ndarray) -> float:
    """Keras suara bagian yang berbunyi saja, 0..1."""
    x = a.astype(np.float32) / 32768
    x = x[np.abs(x) > 0.02]
    return float(np.sqrt(np.mean(x ** 2))) if len(x) else 0.0


def _quiet(pcm: np.ndarray, t: float) -> float:
    """Titik paling hening di sekitar detik t. Titik yang jauh dari t diberi sedikit penalti."""
    hop = RATE // 50
    a = max(0, int((t - NEARBY) * RATE))
    x = pcm[a:min(len(pcm), int((t + NEARBY) * RATE))].astype(np.float32) / 32768
    n = len(x) // hop
    if n < 3 or t <= 0.05:
        return max(0.0, t)
    level = np.convolve(np.sqrt((x[:n * hop].reshape(n, hop) ** 2).mean(axis=1)), np.ones(5) / 5, mode="same")
    at = (a + (np.arange(n) + 0.5) * hop) / RATE
    return float(at[np.argmin(level / (level.max() + 1e-6) + 0.2 * np.abs(at - t) / NEARBY)])


def plan(pcm: np.ndarray, fixes: list[dict]) -> tuple[list[dict], np.ndarray]:
    """(garis waktu, suara baru). Garis waktu = [{start, end, at, length, line}]: detik lama start..end menjadi at..at+length.

    fixes = [{line, action: voice|cut, start, end, exact, audio}]. Bagian lain dari video tidak disentuh."""
    total = len(pcm) / RATE
    pieces, sound = [], []
    pos, at = 0.0, 0.0

    def put(start: float, end: float, wave: np.ndarray, line: int | None) -> None:
        nonlocal at
        wave = wave.astype(np.float32)
        n = min(len(wave) // 2, RATE // 100)
        if n:  # sambungan tidak boleh berbunyi "klik"
            ramp = np.linspace(0, 1, n, dtype=np.float32)
            wave[:n] *= ramp
            wave[-n:] *= ramp[::-1]
        length = len(wave) / RATE
        pieces.append({"start": round(start, 3), "end": round(end, 3), "at": round(at, 3), "length": round(length, 3), "line": line})
        sound.append(np.clip(wave, -32767, 32767).astype(np.int16))
        at += length

    for f in sorted(fixes, key=lambda f: f["start"]):
        a, b = min(f["start"], total), min(f["end"], total)
        if not f.get("exact"):
            a, b = _quiet(pcm, a), total if b >= total - 0.1 else _quiet(pcm, b)
        a = max(pos, a)
        b = max(a, b)
        if b - a < 0.15:
            raise AudioError(f"Rentang waktu kalimat {f['line'] + 1} terlalu pendek atau bertumpuk. Periksa waktu mulai dan selesainya.")
        if a - pos > 0.001:
            put(pos, a, pcm[int(pos * RATE):int(a * RATE)], None)
        if f["action"] == "voice":
            new = _pcm(f["audio"])
            old = _rms(pcm[int(a * RATE):int(b * RATE)]) or _rms(pcm)
            gain = float(np.clip(old / max(_rms(new), 1e-3), 0.25, 4)) if old else 1.0
            put(a, b, np.concatenate([new.astype(np.float32) * gain, np.zeros(int(TAIL * RATE), np.float32)]), f["line"])
        else:
            pieces.append({"start": round(a, 3), "end": round(b, 3), "at": round(at, 3), "length": 0.0, "line": f["line"]})
        pos = b
    if total - pos > 0.001:
        put(pos, total, pcm[int(pos * RATE):], None)
    if at < 1:
        raise AudioError("Hasilnya kosong. Jangan memotong semua kalimat.")
    return pieces, np.concatenate(sound)


def revise(src: Path, out: Path, work: Path, fixes: list[dict], on_progress: Callable[[float], None] | None = None) -> dict:
    """Terapkan perbaikan pada video yang sudah diproses. Gambar di kalimat yang diganti dipercepat atau diperlambat supaya
    pas dengan suara barunya. Mengembalikan durasi dan garis waktu."""
    info = probe(src)
    pieces, sound = plan(_pcm(src), fixes)
    wav = work / "suara.pcm"
    wav.write_bytes(sound.tobytes())
    w, h, fps = info["width"], info["height"], info["fps"]
    rate = f"{fps:.5f}"
    raw = ["-f", "rawvideo", "-pix_fmt", "yuv420p"]
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-nostdin", "-i", str(src), "-an", "-vf", f"fps={rate}", *raw, "-"],
                           stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-nostdin", "-y", *raw, "-s", f"{w}x{h}", "-r", rate, "-i", "-",
                            "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", str(wav), "-map", "0:v", "-map", "1:a",
                            "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-g", "50", "-colorspace", "bt709", "-color_primaries", "bt709",
                            "-color_trc", "bt709", "-color_range", "tv", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(out)],
                           stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    size = w * h * 3 // 2
    total = max(1, round(len(sound) / RATE * fps))
    frame, have, p = b"", -1, 0
    try:
        for k in range(total):
            t = k / fps
            while p < len(pieces) - 1 and t >= pieces[p]["at"] + pieces[p]["length"]:
                p += 1
            x = pieces[p]
            want = int((x["start"] + (t - x["at"]) * (x["end"] - x["start"]) / (x["length"] or 1)) * fps + 1e-6)
            while have < want:
                buf = dec.stdout.read(size)
                if len(buf) < size:  # gambar habis sedikit lebih awal daripada suara: tahan bingkai terakhir
                    have = 1 << 60
                    break
                frame, have = buf, have + 1
            if not frame:
                raise AudioError("Gambar video tidak bisa dibaca")
            enc.stdin.write(frame)
            if on_progress and k % 50 == 0:
                on_progress(k / total)
        enc.stdin.close()
        err = enc.stderr.read().decode(errors="ignore")
        if enc.wait(timeout=600):
            raise AudioError(f"Video gagal disimpan: {err.strip()[-200:]}")
    except BrokenPipeError as e:
        raise AudioError(f"Video gagal disimpan: {enc.stderr.read().decode(errors='ignore').strip()[-200:]}") from e
    finally:
        for proc in (dec, enc):
            if proc.poll() is None:
                proc.kill()
                proc.wait()
        dec.stdout.close()
        enc.stderr.close()
    return {"duration": round(probe(out)["duration"], 2), "timeline": pieces}

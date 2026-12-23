"""Membuat aset マナビ先生 untuk Explainer dari sumber-sensei-2.png (foto user 2026-12-23, headset satu telinga).

Badan, kepala, dan tangan dipakai apa adanya. Hanya dua hal yang diolah: tepi potongannya dibersihkan dari sisa warna
latar, dan bingkai mulut dibuat dengan menurunkan bibir bawah dan dagu dari foto yang sama. Di foto ini mulutnya
tertutup, jadi isi mulut (gigi dan rongga) diambil dari foto lama orang yang sama, sumber-sensei.png.
Jalankan: pip install numpy scipy pillow && python docs/design/sensei-presenter/build_assets.py
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import distance_transform_edt, gaussian_filter, gaussian_filter1d, label, map_coordinates

HERE = Path(__file__).parent
OUT = HERE.parents[2] / "frontend/public/brand"
NAME = "manabi-sensei-presenter-v2"  # nama baru setiap ganti foto, supaya foto lama di cache browser tidak terpakai
TOP = 97  # ruang kosong di atas kepala yang dipotong: tinggi hasil 1220, sama dengan foto lama
X0, Y0, X1, Y1 = 500, 500, 660, 656  # petak mulut + dagu di foto sumber
CHIN = 650.0
LEFT, RIGHT = 531.0, 651.0  # sudut bibir
OPENINGS = [0.0, 0.18, 0.32, 0.46, 0.6, 0.72, 0.84]  # 1.0 = bukaan mulut di foto lama


def curve(points):
    return PchipInterpolator([p[0] for p in points], [p[1] for p in points])


# Foto baru: garis temu bibir dan tepi bawah bibir bawah
LINE = curve([(531, 538.6), (546, 538.4), (570, 538.6), (588, 539), (606, 537.4), (624, 536.4), (642, 535.2), (651, 534)])
LIP_END = curve([(531, 540), (546, 547), (560, 557), (576, 562.5), (591, 564), (606, 562.5), (622, 555), (638, 543), (651, 535)])
# Foto lama: tepi atas dan bawah rongga mulut yang terbuka
OLD_LEFT, OLD_RIGHT = 525.5, 633.0
UPPER = curve([(525, 533.6), (546, 527.4), (558, 522.2), (576, 520.8), (594, 518.2), (608, 518.6), (620, 520.6), (633.6, 521.4)])
LOWER = curve([(525, 534.8), (538, 542.2), (552, 547.6), (570, 550.6), (588, 549.2), (604, 544.2), (618, 535.2), (633.6, 522.2)])


def load(name):
    return np.array(Image.open(HERE / name).convert("RGBA")).astype(np.float32)


px, old = load("sumber-sensei-2.png"), load("sumber-sensei.png")

parts, _ = label(px[..., 3] > 128)
solid = parts == np.argmax(np.bincount(parts[parts > 0]))  # bintik warna di luar badan dibuang
near = distance_transform_edt(~(distance_transform_edt(np.pad(solid, 4, mode="edge"))[4:-4, 4:-4] > 3), return_distances=False, return_indices=True)
rim = distance_transform_edt(np.pad(solid, 4, mode="edge"))[4:-4, 4:-4] <= 3
px[rim, :3] = px[near[0], near[1], :3][rim]  # warna pita tepi diambil dari kain, kulit, atau rambut di sebelahnya
px[..., 3] = np.clip((gaussian_filter(solid.astype(np.float32), 1.1) - 0.5) * 2, 0, 1) * 255

xs, ys = np.arange(X0, X1), np.arange(Y0, Y1)
inside = (xs >= LEFT) & (xs <= RIGHT)
cx = np.clip(xs, LEFT, RIGHT)
line, lip_end = LINE(cx), LIP_END(cx)
ox = OLD_LEFT + (cx - LEFT) / (RIGHT - LEFT) * (OLD_RIGHT - OLD_LEFT)
upper = UPPER(ox)
gap = gaussian_filter1d(np.where(inside, np.maximum(LOWER(ox) - upper, 0), 0), 2.5)


def sample(img, y, x):
    return np.stack([map_coordinates(img[..., c], [y, x], order=3, mode="nearest") for c in range(3)], axis=-1)


def mouth(opening: float) -> np.ndarray:
    shift = opening * gap
    y = np.broadcast_to(ys[:, None].astype(np.float64), (len(ys), len(xs)))
    x = np.broadcast_to(xs[None, :].astype(np.float64), y.shape)
    end = np.maximum(lip_end, line + 1) + shift
    t = np.clip((y - end) / (CHIN - end), 0, 1)
    low = y - shift * (1 - t * t * (3 - 2 * t))  # bibir bawah turun utuh, geserannya memudar sampai garis dagu
    skin = sample(px, np.where(y < line, y, np.maximum(low, line)), x)
    # Isi mulut: gigi atas menempel di bibir atas, bagian bawahnya tertutup bibir bawah
    hole = sample(old, np.minimum(upper + 0.8 + (y - line), LOWER(ox) - 0.8), np.broadcast_to(ox, y.shape))
    depth = np.clip((y - line) / 3, 0, 1) * np.clip((line + shift - y) / 2.5, 0, 1)
    hole *= (0.55 + 0.4 * depth)[..., None]  # bayangan bibir di tepi rongga
    w = np.clip(y - line + 0.5, 0, 1) * np.clip(line + shift - y + 0.5, 0, 1) * np.clip(shift / 1.5, 0, 1)
    out = skin * (1 - w[..., None]) + hole * w[..., None]
    fy = np.minimum(np.arange(len(ys)) + 0.5, len(ys) - np.arange(len(ys)) - 0.5)[:, None] / 6
    fx = np.minimum(np.arange(len(xs)) + 0.5, len(xs) - np.arange(len(xs)) - 0.5)[None, :] / 6
    alpha = np.clip(np.minimum(fy, fx), 0, 1) * 255  # tepi petak menyatu dengan gambar utama
    return np.clip(np.dstack([out, alpha]), 0, 255).round().astype(np.uint8)


figure = Image.fromarray(px.round().astype(np.uint8)).crop((0, TOP, px.shape[1], px.shape[0]))
figure.save(OUT / f"{NAME}.webp", quality=90, method=6)
half = figure.resize((597, 610), Image.LANCZOS)
half.save(OUT / f"{NAME}-597.webp", quality=90, method=6)
Image.fromarray(np.vstack([mouth(o) for o in OPENINGS])).save(OUT / f"{NAME}-mouth.webp", quality=92, method=6)
print(figure.size, half.size, len(OPENINGS), "bingkai mulut", (X0, Y0 - TOP, X1 - X0, Y1 - Y0))

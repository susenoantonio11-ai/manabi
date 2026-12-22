"""Membuat aset マナビ先生 untuk Explainer dari sumber-sensei.png (gambar user 2026-12-22).

Tidak ada bagian yang digambar ulang: tepi latar transparan dihaluskan, lalu bingkai mulut dibuat dengan menggeser
bibir bawah dan dagu dari gambar yang sama. Badan, kepala, dan tangan tidak berubah di bingkai mana pun.
Jalankan: pip install numpy scipy pillow && python docs/design/sensei-presenter/build_assets.py
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates

HERE = Path(__file__).parent
OUT = HERE.parents[2] / "frontend/public/brand"
TOP = 96  # ruang kosong di atas kepala yang dipotong
X0, Y0, X1, Y1 = 500, 496, 660, 650  # petak mulut + dagu di gambar sumber
CHIN = 645.0
LEFT, RIGHT = 525.5, 633.0  # sudut bibir
OPENINGS = [0.04, 0.24, 0.44, 0.64, 0.84, 1.0, 1.14]  # 1.0 = bukaan mulut asli


def curve(points):
    return PchipInterpolator([p[0] for p in points], [p[1] for p in points])


UPPER = curve([(525, 533.6), (546, 527.4), (558, 522.2), (576, 520.8), (594, 518.2), (608, 518.6), (620, 520.6), (633.6, 521.4)])
LOWER = curve([(525, 534.8), (538, 542.2), (552, 547.6), (570, 550.6), (588, 549.2), (604, 544.2), (618, 535.2), (633.6, 522.2)])
LIP_END = curve([(525, 535.2), (538, 556), (552, 569), (570, 574), (588, 574), (604, 567), (618, 551), (633.6, 523.6)])

px = np.array(Image.open(HERE / "sumber-sensei.png").convert("RGBA")).astype(np.float32)
solid = (px[..., 3] > 128).astype(np.float32)
px[..., 3] = np.clip((gaussian_filter(solid, 1.1) - 0.5) * 2, 0, 1) * 255  # tepi masuk sekitar 1 px, sisa warna latar hilang

xs, ys = np.arange(X0, X1), np.arange(Y0, Y1)
inside = (xs >= LEFT) & (xs <= RIGHT)
cx = np.clip(xs, LEFT, RIGHT)
upper, lower, lip_end = UPPER(cx), LOWER(cx), LIP_END(cx)
gap = np.maximum(np.where(inside, lower - upper, 0), 0)


def mouth(opening: float) -> np.ndarray:
    shift = (1 - opening) * gap
    soft = gaussian_filter1d(shift, 3)
    shift = np.where(inside, np.minimum(shift, soft * 1.05 + 0.2), soft)
    edge = lower - shift  # garis atas bibir bawah yang baru
    y = ys[:, None].astype(np.float32)
    t = np.clip((y - (np.maximum(lip_end, lower) - shift)) / (CHIN - (np.maximum(lip_end, lower) - shift)), 0, 1)
    jaw = y + shift * (1 - t * t * (3 - 2 * t))  # geseran memudar sampai garis dagu
    teeth = np.broadcast_to(y, jaw.shape)
    if opening > 1:
        teeth = np.where(y < upper, y, upper + (y - upper) * gap / np.maximum(edge - upper, 1e-3))
    w = np.where((gap > 0.3) & (opening != 1), np.clip(y - edge + 0.5, 0, 1), 1)
    x = np.broadcast_to(xs[None, :].astype(np.float32), jaw.shape)
    out = np.stack([map_coordinates(px[..., c], [jaw, x], order=3) * w + map_coordinates(px[..., c], [teeth, x], order=3) * (1 - w)
                    for c in range(3)], axis=-1)
    fy = np.minimum(np.arange(len(ys)) + 0.5, len(ys) - np.arange(len(ys)) - 0.5)[:, None] / 8
    fx = np.minimum(np.arange(len(xs)) + 0.5, len(xs) - np.arange(len(xs)) - 0.5)[None, :] / 8
    alpha = np.clip(np.minimum(fy, fx), 0, 1) * 255  # tepi petak menyatu dengan gambar utama
    return np.clip(np.dstack([out, alpha]), 0, 255).round().astype(np.uint8)


figure = Image.fromarray(px.round().astype(np.uint8)).crop((0, TOP, px.shape[1], px.shape[0]))
figure.save(OUT / "manabi-sensei-presenter.webp", quality=90, method=6)
half = figure.resize((598, round(598 * figure.height / figure.width)), Image.LANCZOS)
half.save(OUT / "manabi-sensei-presenter-598.webp", quality=90, method=6)
Image.fromarray(np.vstack([mouth(o) for o in OPENINGS])).save(OUT / "manabi-sensei-presenter-mouth.webp", quality=92, method=6)
print(figure.size, half.size, len(OPENINGS), "bingkai mulut", (X0, Y0 - TOP, X1 - X0, Y1 - Y0))

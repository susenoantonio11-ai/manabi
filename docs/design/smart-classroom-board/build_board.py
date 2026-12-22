"""Aset papan tulis dari foto user "Classic Green Chalkboard with Chalk and Eraser" (docs/68).

frame.webp   = bingkai kayu saja (tengah transparan), dipasang sebagai border-image supaya sudutnya tidak tertarik
surface.webp = permukaan hijau tanpa benda, surface-tall.webp = versi yang bisa disambung ke bawah untuk teks panjang
tools.webp   = penghapus dan tiga kapur, latar transparan
Jalankan dari akar repo: python docs/design/smart-classroom-board/build_board.py
"""
from pathlib import Path

import cv2
import numpy as np

HERE, OUT = Path(__file__).parent, Path("frontend/public/classroom")
img = cv2.imread(str(HERE / "reference-board.webp"))
X0, X1, Y0, Y1 = 13, 1659, 95, 824            # tepi luar bingkai di foto
IX0, IX1, IY0, IY1 = 54, 1618, 136, 780       # permukaan hijau
save = lambda name, a, q=88: cv2.imwrite(str(OUT / name), a, [cv2.IMWRITE_WEBP_QUALITY, q])

frame = cv2.cvtColor(img[Y0:Y1, X0:X1], cv2.COLOR_BGR2BGRA)
frame[IY0 - Y0:IY1 - Y0 + 1, IX0 - X0:IX1 - X0] = 0
frame[IY1 - Y0 - 2:IY1 - Y0 + 7, 60:600] = frame[IY1 - Y0 - 2:IY1 - Y0 + 7, 760:1300]      # kaki penghapus dan kapur bukan bagian bingkai
save("frame.webp", frame, 90)

# Permukaan: benda di kiri bawah ditutup tekstur dari baris yang sama di sebelahnya
clean = img.astype(np.float32)
bx, by, bw, bh = 85, 700, 510, IY1 - 700
m = np.zeros(img.shape[:2], np.float32)
m[by + 14:IY1 + 40, bx + 15:bx + bw - 15] = 1
m = cv2.GaussianBlur(m, (0, 0), 7)[by:by + bh, bx:bx + bw, None]
clean[by:by + bh, bx:bx + bw] = clean[by:by + bh, bx:bx + bw] * (1 - m) + clean[by:by + bh, bx + 560:bx + 560 + bw] * m
s = np.clip(clean[IY0 + 4:IY1 - 6, IX0 + 4:IX1 - 4], 0, 255).astype(np.uint8)
save("surface.webp", s, 82)
save("surface-tall.webp", np.vstack([s, s[::-1]]), 70)

# Penghapus dan kapur: bentuknya persegi bersudut bulat, jadi topengnya digambar tepat di tepinya
tx, ty, tw, th = 104, 724, 472, 62
a = np.zeros((th * 4, tw * 4), np.uint8)
for x0, y0, x1, y1, r in [(108, 728, 263, 761, 5), (108, 752, 263, 784, 5), (305, 766, 391, 783, 5), (400, 766, 475, 783, 5), (489, 766, 571, 783, 5)]:
    p, q = ((x0 - tx + r) * 4, (y0 - ty + r) * 4), ((x1 - tx - r) * 4, (y1 - ty - r) * 4)
    cv2.rectangle(a, p, q, 255, -1)
    cv2.rectangle(a, p, q, 255, r * 8)
cv2.fillPoly(a, [np.int32([[0, 0], [15 * 4, 0], [15 * 4, 4 * 4], [4 * 4, 22 * 4], [0, 22 * 4]])], 0)   # sudut miring penghapus
a = cv2.resize(a, (tw, th), interpolation=cv2.INTER_AREA)
save("tools.webp", np.dstack([img[ty:ty + th, tx:tx + tw], a]), 92)

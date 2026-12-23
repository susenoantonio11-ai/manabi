"""Bahu dan lengan luar jas untuk figur video yang bahunya terpotong tepi rekaman (docs/65).

Sumbernya foto lama (sumber-sensei.png tanpa 96 piksel teratas), jasnya sama dengan foto 2026-12-23. Tangan dan manset diganti kain jas, karena
tangan yang bergerak datang dari video. Hasil: sleeves.webp seukuran figur video contoh (570x960) ditambah PAD kiri kanan.
Jalankan dari akar repo: python docs/design/sensei-presenter/build_sleeves.py
"""
import cv2
import numpy as np

W, H, PAD = 570, 960, 170
# Gambar resmi -> piksel video, dari pencocokan titik kerah dan jas (SIFT, badan saja)
M = np.float32([[0.767332, 0.001349, -156.2836 + PAD], [-0.001349, 0.767332, 21.4198]])
S = cv2.imread("docs/design/sensei-presenter/sumber-sensei.png", cv2.IMREAD_UNCHANGED)[96:]
w = cv2.warpAffine(S, M, (W + 2 * PAD, H), flags=cv2.INTER_AREA)
rgb, a = w[:, :, :3].astype(np.float32), w[:, :, 3].astype(np.float32) / 255
rng = np.random.default_rng(7)
grain = cv2.GaussianBlur(rng.normal(0, 1, (H, W + 2 * PAD)).astype(np.float32), (0, 0), 0.8) * 3
out = np.zeros((H, W + 2 * PAD, 4), np.float32)
JAS = np.float32([43, 26, 23])      # warna jas di tepi video (BGR), supaya sambungannya tidak terlihat
TOP, REF, INNER = 440, 590, 120     # REF = baris terakhir lengan yang bersih dari tangan
xs = np.arange(W + 2 * PAD)
for flip in (False, True):
    c, al = (rgb[:, ::-1], a[:, ::-1]) if flip else (rgb, a)
    edge = np.array([np.argmax(r > 0.5) if (r > 0.5).any() else W for r in al])
    end = 36 if not flip else 24                       # tepi lengan di dasar gambar
    e0 = edge[REF]
    line = e0 + (end - e0) * (np.arange(H) - REF) / (H - REF)
    # Warna lengan dari tepi ke dalam, rata-rata baris bersih
    prof = np.mean([c[y, edge[y] + 2:edge[y] + 2 + 60] for y in range(REF - 30, REF)], axis=0)
    prof = cv2.GaussianBlur(prof[None], (0, 0), 6)[0]
    side = np.zeros((H, W + 2 * PAD, 4), np.float32)
    for y in range(TOP, H):
        ed = float(edge[y]) if y < REF else line[y]
        d = xs - ed
        col = np.stack([np.interp(d, np.arange(60), prof[:, i]) for i in range(3)], 1) + grain[y][:, None]
        t = np.clip((y - (REF - 50)) / 50, 0, 1)
        alpha = al[y] * (1 - t) + np.clip(d + 0.5, 0, 1) * t if y >= REF - 50 else al[y]
        near = np.clip(d / 55, 0.35, 1)[:, None]        # makin dekat badan makin sama dengan jas di video
        side[y, :, :3] = (c[y] * (1 - t) + col * t) * (1 - near + near * JAS / prof[-20:].mean(0))
        side[y, :, 3] = alpha * np.clip((PAD + INNER - xs) / 40, 0, 1) * 255   # memudar di balik badan
    if flip:
        side = side[:, ::-1]
    m = side[:, :, 3] > out[:, :, 3]
    out[m] = side[m]
cv2.imwrite("frontend/public/brand/manabi-sensei-sleeves.webp", np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90])

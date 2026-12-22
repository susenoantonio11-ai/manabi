# 68. Papan tulis dan layout Sensei tetap di Smart Classroom

Permintaan user 2026-12-22 21:55 WIB: foto papan baru dan layout Sensei dari kit terlampir menjadi mockup TETAP di semua halaman kelas, papan video pembahasan sama dengan Smartboard, bagian lain tidak diubah. Acuan: `docs/design/smart-classroom-board/` (`reference-mockup.webp`, `reference-board.webp`, kit CSS dan INTEGRATION).

## Papan
- Satu aturan `.avr-chalk, .avc-chalk .srd-text` di `globals.css` untuk Smartboard, Video Sensei, Papan bersuara, dan teks materi.
- Aset `public/classroom/` dibuat `build_board.py` dari foto user: `frame.webp` (bingkai, border-image supaya sudut tidak tertarik), `surface.webp`, `surface-tall.webp` (teks panjang), `tools.webp` (penghapus dan kapur). Isi pelajaran tetap HTML.

## Sensei
- Isi 70% kiri, panggung 27% kanan, jarak kanan 2,5%, tinggi badan 83% papan hijau, berdiri di bingkai bawah. Tablet: 30% dan 1,5%. Ponsel: tulisan di atas, Sensei 65% di kanan bawah.
- Sebelum video diputar tampil figur resmi (kedua tangan terlihat), lalu berganti halus ke video. Ukuran keduanya sama.
- `bodyBox` di `video-figure.tsx`: rekaman dengan ruang kosong di bawah badan (penyebab Sensei kecil dan melayang) dibaca dari topeng bingkai pertama, lalu diperbesar dan digeser tanpa distorsi. Berlaku untuk video lama tanpa unggah ulang.
- Suara dan gerak mulut tidak diubah.

Tes: `e2e/explainer-video.mjs` di 1440, 1280, 1024, 768, dan 390.

# 66. Smartboard dan Pembahasan satu isi, avatar presisi

Permintaan user 2026-12-22 20:41 WIB: isi Smartboard harus sama dengan video pembahasan (tampilannya berbeda), dan avatar di papan dibuat presisi seperti gambar contoh. Berlaku di semua halaman kelas.

## Satu isi
- `lib/use-explainers.ts` memuat naskah dan video yang sudah disetujui sekali di `ai-virtual-room.tsx`, dipakai tab Pembahasan dan Smartboard. Perubahan dari admin muncul di keduanya.
- `smart-board.tsx` membagi isi per bagian dengan komponen papan yang sama (`VideoBoard`, `ExplainerBoard`), tanpa avatar dan tanpa suara otomatis. Pilihan bahasa dan tampilan (Video Sensei atau Papan bersuara) mengikuti pilihan siswa di Pembahasan.
- Urutan sumber: video atau naskah yang disetujui, lalu data pelajaran halaman kelas (`virtualLesson.board`), lalu teks materi lewat `SlideReader`. Pembahasan soal yang belum dijawab tetap terkunci.
- "Bacakan papan" dan "Sensei, jelaskan" memakai tulisan bagian yang sedang tampil.

## Satu gaya papan
- Bingkai kayu dan papan hijau hanya dari aturan `.avr-chalk, .avc-chalk .srd-text` di `globals.css`.
- Tulisan sebesar mungkin (2,2rem, ponsel 1,45rem), lalu dikecilkan otomatis sampai seluruh kalimat bagian itu muat (`useFit`).
- 日本 ditulis にほん pada furigana (`services/furigana.py`, dan `Ruby` untuk kalimat yang sudah tersimpan).

## Avatar presisi
- Ukuran dari `--fh` (tinggi figur) dan `--fw` di `.exp-screen > *`: menempel di bingkai bawah, kepala di bawah bingkai atas, jarak kanan 1,5rem. Figur diam dan video memakai ukuran yang sama. Ponsel: figur di tengah bawah, tulisan di atasnya.
- Rekaman tegak HeyGen memotong bahu. `manabi-sensei-sleeves.webp` (dari gambar resmi yang sama, `docs/design/sensei-presenter/build_sleeves.py`) dipasang diam di belakang video. Hanya dipakai bila bentuk, tinggi bahu, dan warna jas di bingkai pertama cocok (`sleeveShift` di `video-figure.tsx`), jadi avatar lain tidak ditambah apa pun. Video lama tidak perlu diunggah ulang.
- Suara dan gerak mulut tidak diubah.

Tes: `e2e/explainer-video.mjs` (1440 dan 390) dan `e2e/explainer.mjs`.

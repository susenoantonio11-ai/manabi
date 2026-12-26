# 133. Meja Video Sensei di Tambah Materi

Diminta user 2026-12-26 07:23 WIB ("design untuk video senseinya juga harus di ubah"). Yang berubah hanya susunan dan tampilannya.
Semua fitur video lama tetap ada, dan API serta datanya tidak berubah.

## Meja (`?section=explainer`)
1. **Perlu kamu lanjutkan**: naskah dan video yang belum tayang, daftar pendek yang digulung naik turun (docs/139).
2. **Buat pembahasan baru**: satu pemilih materi untuk tiga cara, kartu 動画票, dan satu tombol merah (di ponsel di bilah bawah).

| Cara | Isi |
|---|---|
| 先生の動画 Buat video otomatis | naskah AI, suara, dan gestur dari MANABI (docs/82, 97) |
| 動画を入れる Unggah video HeyGen | AI menulis papannya, atau berkas materi dan naskah per bagian (docs/65, 75, 89) |
| 声の黒板 Papan bersuara | naskah AI tanpa video, tiga mode (docs/60) |

3. **Sudah tayang**: folder level lalu jenis materi (docs/96), dan Papan bersuara yang tayang.

## Ruang kerja
Membuka satu naskah atau video menampilkan ruangnya sendiri: tombol kembali, langkah yang sedang berjalan, papan, lalu tautan lompat ke
naskah acuan, papan AI, berkas papan, gestur, perbaikan kalimat, dan isi papan. Meja dan ruang hanya disembunyikan, tidak dilepas, jadi isian
yang belum disimpan tidak hilang saat berpindah. Pemutarnya berhenti saat ruang ditinggalkan.

## Kode
`explainer-video-studio.tsx` (susunan), `explainer-studio.tsx` (pemilih dan Papan bersuara), `video-desk.tsx`, `video-desk.css`,
`level-pick.tsx`, teks di `material-desk/desk-text.ts` (`video`). Gaya `.mam-*`, `.exs-*`, `.exv-*`, `.exm-*` pindah dari globals.css ke `video-desk.css`.

## Tes
`e2e/video-folders.mjs`, `explainer.mjs`, `material-types.mjs`, `pattern-list.mjs`, `all-topics.mjs`, `script-tools.mjs`, `video-maker.mjs`,
`gesture-repair.mjs`, `video-download.mjs`, `video-board-download.mjs` (CLIP minimal 20 detik dan bersuara), `add-material.mjs` (sampai 360 px).

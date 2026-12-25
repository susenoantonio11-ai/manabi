# 48. Dokkai 読解 (Learning Center > Dokkai)

> Halaman utama dan Dokkai Practice di dokumen ini sudah diganti Reading Master Class, lihat docs/115.

Paket desain: `~/Downloads/MANABI_Dokkai_Complete_Package_v2` (5 mockup) + gambar desain dari user (2026-12-20).

## Rute
- `/practice/reading` (DokkaiHub): banner SceneBanner tetap (app-shell `MODULE_BANNERS`), Back + breadcrumb, pilih level
  (Semua/N5..N1), kartu Artikel & Bacaan dan Latihan Dokkai, Rekomendasi Bacaan, Manfaat, Progress, Akses Cepat, Tips,
  Chat マナビ先生.
- `/practice/reading/library` (DokkaiLibrary): daftar bacaan + pembaca (teks halaman materi dari
  `GET /learning-materials/{id}`), ukuran teks, tombol latihan bacaan, Chat マナビ先生.
- `/practice/reading/class?level=N&material=ID&q=POS&tab=...` (DokkaiClass): ClassShell standar (Back, Roadmap hide,
  tab Class/Slide/Materi/Latihan, Peserta/Chat/Materi/Tugas, Tambah Materi admin). Roadmap = bacaan (soal berurutan
  dengan passage sama) dan soalnya.

## Data (nyata saja)
- Materi: `GET /learning-materials/catalog?level=N`, hanya materi dengan `category_counts.reading > 0`.
- Latihan: `POST /learning-materials/session {level, categories:["reading"], mode:"learning", material_ids}` (sesi
  dilanjutkan otomatis), `GET /practice/sessions/{id}`, jawab `POST /practice/sessions/{id}/answers`.
- Progress di halaman utama: sesi berjudul `Learning Materials N{level}: reading` dari `GET /practice/sessions`.
- Chat: `components/class/sensei-chat.tsx`, `POST /ai/tutor/messages` dengan `question_id` soal aktif. AI mati = status
  jujur, tanpa jawaban palsu.

## Mockup 04 (Tambah Materi) dan 05 (Manajemen Materi)
Fitur admin ini sudah ada: Tambah Materi -> Content Studio, Kelola Materi -> Question Bank (publish ke Learning
Materials). Tidak dibuat ulang supaya tidak ada dua alur pengelolaan.

## Gambar
`public/dokkai/*.webp` dipotong dari grid aset user tanpa diperbesar: `@2x` = resolusi asli ubin (±346 px), 1x =
setengahnya, `srcset` + `sizes`. Kartu tidak pernah lebih lebar dari setengah ukuran asli, jadi tajam di layar 2x/3x.
Gambar package `*_HD` tidak dipakai karena hasil upscale (blur). Ubin bersakura tidak dipakai (aturan momiji).

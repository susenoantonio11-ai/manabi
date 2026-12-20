# 45. Kelas JFT (JFT-Basic Course)

Sumber: `~/Downloads/MANABI_JFT_Class_Complete_Kit` (salinan spesifikasi di `docs/design/jft-class`).
Mengikuti standar kelas permanen (`CLAUDE.md`, docs/44): ClassShell, semua teks hitam, merah hanya aksen non-teks.

## Rute
- Kartu JFT di `/course` (panah) membuka `/course/jft` (sebelumnya sementara ke Learning Center level N4).
- `/course/jft`: dashboard. Back + breadcrumb, hero kampus (aset resmi `public/portal/campus-winter.webp`),
  ringkasan (progres, 5 modul, total pertemuan, pertemuan selesai), 5 kartu fokus berurutan Grammar, Vocabulary,
  Reading, Choukai, Kanji dengan gambar dari kit (`public/course/jft/*.webp`), JFT Mock Examination (ke `/mock-exam`),
  aktivitas terakhir, target JFT.
- `/course/jft/{grammar|vocabulary|reading|choukai|kanji}`: halaman kelas memakai `ClassShell`
  (Back ke riwayat atau `/course/jft`, Roadmap Kelas hide/unhide, tab Class/Slide/Materi/Latihan,
  Peserta/Chat MANABI Sensei/Materi/Tugas, Tambah Materi hanya admin ke Content Studio yang admin-only di backend).
  Pertemuan aktif ada di URL (`?lesson=g3`).

## Data
- Kurikulum: `frontend/src/lib/jft-curriculum.ts`. Grammar 8 pertemuan (pola dasar, ～たいです, ～てください,
  ～てもいいですか, ～てはいけません, partikel), Vocabulary 5 tema, Reading 4 teks pendek buatan MANABI, Kanji 5 pertemuan.
- Kanji: arti, onyomi, kunyomi, jumlah goresan dari Kanji Library (`/kanji-library/kanji/{char}`), urutan goresan dari
  pemutar `StrokeOrder` (KanjiVG). Data yang tidak ada tampil "belum tersedia".
- Choukai: belum ada audio JFT, modul tampil "Segera" dan kelas mengarah ke `/practice/choukai`. Tidak ada audio palsu.
- Materi: katalog Learning Materials level N4 yang punya soal kategori sesuai (listening untuk Choukai).
- Progres dan aktivitas: localStorage per akun (`manabi.jft.progress.<userId>`), belum di server. Angka contoh dari
  mockup (35%, 48 pertemuan, 8 minggu) tidak dipakai.

## Uji
`e2e/jft-class.mjs` (butuh akun admin, opsional `SHOTS=<folder>` untuk screenshot).

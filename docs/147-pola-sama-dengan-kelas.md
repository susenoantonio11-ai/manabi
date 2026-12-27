# Pola di Tambah Materi sama dengan kelas Grammar

User 2026-12-27 07:57 WIB: daftar pola di Tambah Materi belum sinkron dengan susunan di classroom, N4 dan N3. 08:02 WIB: "pola diluar buku dihapus kecuali yang sudah ada video."

## Aturan

| Level | Isi kelas dan pemilih pola |
| --- | --- |
| N4 sampai N1 (punya buku 文法, N2 sejak docs/150, N1 sejak docs/157) | Pola di buku, per minggu dan urut nomornya. Di bawahnya hanya pola level itu yang sudah punya video |
| N5 | Pola di Grammar Library per kategori seperti di kelas. Pemilih menambah nama katalog (docs/80) yang belum ada di kelas, di bagian bawah |
| JFT | Tidak berubah, kelasnya punya susunan sendiri |

"Sudah ada video" = video Sensei yang sudah dibuat (selain draf naskah, gagal, dan arsip) atau papan bersuara yang tayang (`grammar_book.with_video`).

Yang dihapus hanya tempatnya di daftar. Polanya, soal, penjelasan, dan progres siswa tetap di database. Pola yang sedang dibuka lewat tautan, pencarian, atau favorit tetap tampil (`keep`), supaya tautan lama tidak membuka pola lain. Pola baru yang ditulis guru di level yang punya buku tetap terpilih selama dikerjakan dan menetap di daftar begitu videonya ada.

## Kode

- `classItems` dan `classGroups` di `components/grammar/grammar-eco-data.ts` menentukan isi dan susunannya. Dipakai roadmap, halaman depan kelas, Grammar Master Class, dan pemilih di `explainer-studio.tsx`.
- `lesson_pattern.choices` mengirim pola dengan urutan yang sama dengan `GET /grammar`, `in_class` membedakannya dari nama katalog.
- `GET /site/curriculum` mengirim `with_video` untuk buku tata bahasa.

## Jumlah soal

Angka "n soal" hanya menghitung soal yang sudah terbit. Soal dari buku masih draf sampai akun official menandainya sudah diperiksa lalu menerbitkannya di Tambah Materi > Soal dan kuis.

## Tes

`ONLY=picker BOOK=x node e2e/bunpou-book.mjs` setelah keempat buku diunggah, dan `backend/tests/test_grammar_book.py`.

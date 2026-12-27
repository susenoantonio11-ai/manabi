# Buku 読解 N5 di dalam MANABI

Diminta user 2026-12-27 20:07 WIB ("masukkan yang dokkai ke classroom"). Buku kurikulum Reading Master Class yang pertama: 40 pertemuan dalam 8 minggu, dua jilid, 15 soal bacaan di setiap pertemuan, gerbang di pertemuan 10, 20, 30, dan 40.

## Yang ditambahkan

- `dokkai-n5` di `reading_book.BOOKS` (server) dan `READING_BOOKS` (`curriculum-data.ts`), kerangka judul `curriculum-d5-outline.json`, teks tiga bahasa `curriculum-reading-text.ts`, dan sampul "Baris warna".
- `/about/kurikulum#dokkai-n5` = penjelasan buku. Halaman, pembaca buku, pemutar suara, dan panel Unduh buku memakai komponen yang sama dengan buku 文法. Panel unduhnya dua jilid (`d5-pdf-1`, `d5-pdf-2`, `d5-voiced-1`, `d5-voiced-2`).
- Tombol "Putar bacaan utama" membacakan bacaan utama pertemuan itu berurutan, kalimatnya menyala (`data-baca` di paket, `mainAction` = `text`). Pertemuan gerbang tidak punya bacaan utama, jadi tombolnya tidak tampil.
- Kelas Reading N5 (`/practice/reading/class`) mengikuti minggu di buku begitu paketnya diunggah: satu entri roadmap per minggu, hanya minggu yang sedang dibuka yang terbuka. Bacaan MANABI yang lama tetap ada di bawahnya. Sebelum paket diunggah kelasnya tetap seperti semula.
- Tab Materi > Pelajaran menampilkan tujuan, halaman buku yang bersuara (`BookLesson`), dan bacaan utama dengan furigana serta artinya.
- Tab Latihan pertemuan buku berisi soal buku pertemuan itu dengan bacaannya sendiri dan pembahasannya, ditambah kuis arti kata dari daftar kata pertemuan itu.

## Paket

Format buku sama dengan buku lain (`manabi-book/1`). Paket buku 読解 wajib membawa `kelas.json` berformat `manabi-reading/1` (`reading_book.parse`), tanpa itu paketnya ditolak. Isi buku tidak ada di repo, tes, atau dokumen.

## Alamat tercetak

`#d5-1` sampai `#d5-40` tercetak sebagai QR di dua jilid. Alamat itu tidak boleh diubah dan harus dikenali tanpa login.

## Batas

- Soal buku hanya ada di halaman buku dan tab Latihan pertemuannya. Soal itu tidak masuk Question Bank dan tidak dipakai di Simulasi, karena kuncinya tercetak.
- Soal yang memakai peta (11 dari 600) hanya ada di halaman buku, karena petanya tidak bisa ditulis sebagai teks.
- Pertemuan buku tidak punya papan interaktif lima langkah. Bukunya dibaca di tab Materi.
- Level bacaan adalah perkiraan. Isi bahasa Jepangnya belum diperiksa guru atau penutur asli. Suaranya dibuat mesin.

## Tes

`BOOK=buku-dokkai-n5.zip node e2e/dokkai-book.mjs` dan `backend/tests/test_curriculum.py` (isi karangan, bukan isi buku).

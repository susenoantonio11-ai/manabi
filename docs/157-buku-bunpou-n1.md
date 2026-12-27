# Buku 文法 N1 di dalam MANABI

Dikerjakan 2026-12-27 sesudah buku N1 selesai, mengikuti pola N3 dan N2. Buku kurikulum kelima, khusus tata bahasa N1: 132 pola, 17 bengkel, ulangan, gerbang, dan simulasi, 70 pertemuan dalam 14 minggu, empat jilid, 1.540 soal. Cara kerjanya sama persis dengan buku N4 (docs/144), N3 (docs/146), dan N2 (docs/150). Halaman ini hanya mencatat yang berbeda.

## Yang ditambahkan

- `bunpou-n1` di `grammar_book.BOOKS` dan `GRAMMAR_BOOKS`, kerangka judul `curriculum-n1-outline.json`, teks tiga bahasa, dan sampul "Puncak bersalju".
- Kelas Grammar N1 mengikuti minggu di buku begitu paketnya diunggah. Sebelum itu kelasnya tetap seperti semula.
- Pemilih pola N1 di Tambah Materi hanya berisi pola di buku dan pola yang sudah punya video (docs/147). Sesudah ini hanya N5 yang belum punya buku.
- Tumpukan buku di `/smart-classroom` (docs/156) sekarang menulis jumlah pola dan minggu N1.

## Alamat tercetak

`#n1-1` sampai `#n1-149` tercetak sebagai QR di empat jilid. Alamat itu tidak boleh diubah dan harus dikenali tanpa login.

## Batas

- Level setiap pola adalah perkiraan. JLPT tidak menerbitkan daftar resmi.
- Isi bahasa Jepangnya belum diperiksa guru atau penutur asli.
- Angka gerbang adalah ukuran latihan, bukan perkiraan nilai JLPT.

## Tes

`LEVEL=1 BOOK=buku-bunpou-n1.zip node e2e/bunpou-book.mjs` dan `backend/tests/test_grammar_book.py` (isi karangan, bukan isi buku).

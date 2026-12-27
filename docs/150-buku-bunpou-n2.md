# Buku 文法 N2 di dalam MANABI

Ditanyakan user 2026-12-27 11:25 WIB ("sudah dikirim ke classroom?"). Buku kurikulum keempat, khusus tata bahasa N2: 133 pola, 17 bengkel, ulangan, gerbang, dan simulasi, 70 pertemuan dalam 14 minggu, empat jilid, 1.560 soal. Cara kerjanya sama persis dengan buku N4 (docs/144) dan N3 (docs/146). Halaman ini hanya mencatat yang berbeda.

## Yang ditambahkan

- `bunpou-n2` di `grammar_book.BOOKS` dan `GRAMMAR_BOOKS`, kerangka judul `curriculum-n2-outline.json`, teks tiga bahasa, dan sampul "Hutan bambu".
- Kelas Grammar N2 mengikuti minggu di buku begitu paketnya diunggah. Sebelum itu kelasnya tetap seperti semula.
- Pemilih pola N2 di Tambah Materi hanya berisi pola di buku dan pola yang sudah punya video (docs/147).

## Alamat tercetak

`#n2-1` sampai `#n2-150` tercetak sebagai QR di empat jilid. Alamat itu tidak boleh diubah dan harus dikenali tanpa login.

## Batas

- Level setiap pola adalah perkiraan. JLPT tidak menerbitkan daftar resmi.
- Isi bahasa Jepangnya belum diperiksa guru atau penutur asli.
- Angka gerbang adalah ukuran latihan, bukan perkiraan nilai JLPT.

## Tes

`LEVEL=2 BOOK=buku-bunpou-n2.zip node e2e/bunpou-book.mjs` dan `backend/tests/test_grammar_book.py` (isi karangan, bukan isi buku).

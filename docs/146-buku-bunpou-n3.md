# Buku 文法 N3 di dalam MANABI

Ditanyakan user 2026-12-27 06:30 WIB ("sudah di kirim ke classroom belum ?"). Buku kurikulum ketiga, khusus tata bahasa N3: 133 pola, 19 bengkel, ulangan, gerbang, dan simulasi, 75 pertemuan dalam 15 minggu, empat jilid, 1.585 soal. Cara kerjanya sama persis dengan buku N4 (docs/144). Halaman ini hanya mencatat yang berbeda.

## Satu kode untuk semua buku tata bahasa

- Backend: `grammar_book.BOOKS` memuat slug dan levelnya (`bunpou-n4` = 4, `bunpou-n3` = 3). Unggahan, draf soal, dan naskah video mengikuti daftar itu.
- Frontend: `GRAMMAR_BOOKS` di `components/about/curriculum-data.ts`. Penjelasannya digambar `curriculum-grammar.tsx` dengan teks di `curriculum-grammar-text.ts`. Kelas Grammar memilih bukunya lewat `grammarBookOf(level)`.
- Buku tata bahasa berikutnya cukup menambah satu baris di kedua daftar, kerangka judul, teks, dan sampul.

## Alamat tercetak

`#n3-1` sampai `#n3-152` tercetak sebagai QR di empat jilid. Alamat itu tidak boleh diubah dan harus dikenali tanpa login.

## Pola yang sama di dua buku

Grammar Library menyimpan satu baris untuk satu nama pola. Pola N3 yang sudah ada di sana dipakai bersama dan tulisannya tidak ditimpa, walau levelnya tercatat berbeda. Pola baru masuk sebagai N3. Pelajaran ulangan N4 (145), menulis pendapat (149), dan membagi waktu (150) bukan satu pola, jadi tidak masuk Grammar Library dan soalnya masuk draf minggunya sebagai soal campuran.

## Batas

- Level setiap pola adalah perkiraan. JLPT tidak menerbitkan daftar resmi.
- Isi bahasa Jepangnya belum diperiksa guru atau penutur asli.
- Angka gerbang adalah ukuran latihan, bukan perkiraan nilai JLPT.

## Tes

`LEVEL=3 BOOK=buku-bunpou-n3.zip node e2e/bunpou-book.mjs` dan `backend/tests/test_grammar_book.py` (isi karangan, bukan isi buku).

# Buku Persiapan JFT-Basic A2 di dalam MANABI

Diminta user 2026-12-28 21:18 WIB ("selanjutnya pasang ke classroom?"). Buku kurikulum Persiapan & Simulasi Ujian JFT: satu jilid, 60 pertemuan dalam 12 minggu, dibedah menurut empat bagian ujian (文字と語彙, 会話と表現, 聴解, 読解) ditambah bagian pengenalan dan bagian strategi serta simulasi. Gerbang di pertemuan 17, 32, 44, dan 54.

## Yang ditambahkan

- `jft-a2` di `exam_book.BOOKS` (server) dan `JFT_BOOK` (`curriculum-data.ts`), kerangka judul `curriculum-jft-outline.json`, teks tiga bahasa `curriculum-jft-text.ts`, dan sampul "Empat bagian".
- `/about/kurikulum#jft-a2` = penjelasan buku. Halaman, pembaca buku, pemutar suara, dan panel Unduh buku memakai komponen yang sama dengan buku lain. Panel unduhnya satu PDF (`jft-pdf-1`).
- Tanda Audio di halaman buku bisa ditekan dan memutar potongan suaranya (`data-a`).
- Kelas buku `/course/jft/book` (`jft-book-class.tsx`) di ClassShell: roadmap enam bagian dan 60 pertemuan, tab pelajaran berisi tujuan dan halaman buku, tab Latihan berisi soal buku pertemuan itu lewat `material-practice`. Soal mendengar memutar potongan suara buku (`book:` di `practice-sound.ts`, `book-clip.ts`), naskah suaranya baru tampil setelah dijawab.
- Halaman `/course/jft` punya tautan ke kelas buku.

## Paket

Format buku sama dengan buku lain (`manabi-book/1`). Paket buku ujian wajib membawa `kelas.json` berformat `manabi-exam/1` (`exam_book.parse`), tanpa itu paketnya ditolak. Isi buku tidak ada di repo, tes, atau dokumen.

## Alamat tercetak

`#jft-1` sampai `#jft-60` tercetak sebagai QR di buku. Alamat itu tidak boleh diubah dan harus dikenali tanpa login.

## Batas

- Soal buku hanya ada di halaman buku dan tab Latihan pertemuannya. Soal itu tidak masuk Question Bank dan tidak dipakai di Simulasi, karena kuncinya tercetak.
- Soal yang jawabannya bergantung pada gambar hanya ada di halaman buku.
- Tamu melihat judul pertemuan saja. Kelas bukunya meminta masuk.
- Soalnya latihan buatan MANABI, bukan soal resmi, dan nilai resmi 10 sampai 250 tidak pernah ditebak.
- Isi bahasa Jepangnya belum diperiksa guru atau penutur asli. Suaranya dibuat mesin.

## Tes

`BOOK=buku-jft-a2.zip node e2e/jft-book.mjs` dan `backend/tests/test_curriculum.py` (isi karangan, bukan isi buku).

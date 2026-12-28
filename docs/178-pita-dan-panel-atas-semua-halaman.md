# 178. Pita pengumuman dan panel atas selalu terlihat di semua halaman

Diminta user 2026-12-28 16:02 WIB: di beranda pita promosi dan panel atas selalu terlihat saat halaman digulung, di halaman lain tidak. Sekarang semua halaman sama. Pukul 16:09 WIB: warna sorot tombol Masuk, bahasa, dan lonceng masih merah muda lama, disamakan dengan panel atas yang sekarang.

## Yang berubah

- Pita pengumuman (`LandingPromo`) tampil dan menempel di atas pada SEMUA halaman, termasuk kelas, ujian, latihan, alat admin, login, dan daftar. Ukurannya ukuran beranda: 42 px, 36 px sampai lebar 820 px.
- Panel atas (`.lp-header`) menempel tepat di bawah pita.
- Dua token di `globals.css`: `--mnb-promo` (tinggi pita) dan `--mnb-head` (pita + panel atas). Semua bagian yang menempel di bawah header memakai `--mnb-head`: ruang Smart Classroom (`--room-top`), Ruang Belajar, ruang baca berita, lembar jawaban ruang ujian, kartu ujian, Tambah Materi, dan Kanji/Vocabulary Flashcard. Lompatan ke bagian halaman bergeser lewat `scroll-padding-top` di `html`.
- Aturan khusus beranda (`--ht-promo` di `home.css`) dihapus, karena sudah menjadi aturan umum.
- Sorotan kursor di tombol Masuk, bahasa, lonceng, menu pilihan, dan menu profil: kuning muda `#fff3cc`, sama dengan Beranda dan isi Jelajahi. Merah muda lama (`#fbefe9`, `#fff3f1`) tidak dipakai lagi di header.

## Isi pita yang baru (user 16:10 WIB)

- Berita terbaru di rak Artikel & Bacaan, dengan tanggal beritanya dan judul aslinya, membuka ruang bacanya. Judul dimuat sesudah halaman tampil. Rak belum punya berita harian, jadi pita tidak menyebut "hari ini".
- Pengingat hari ujian untuk siswa: sisa hari sampai tanggal yang ia pilih sendiri (`target_exam_date`). Belum memilih tanggal = tidak tampil, tidak ditebak.
- Pengingat kartu ulangan dan program yang dilanjutkan tetap ada.

## Aturan untuk halaman baru

- Jangan menulis jarak tetap (`5rem`, `80px`) untuk bagian yang menempel di bawah header. Pakai `var(--mnb-head)`.
- Jangan menyembunyikan pita di halaman tertentu.

## Uji

`e2e/top-menu.mjs`: 26 halaman di lebar 1440 dan 390, digulung ke tiga posisi, pita di y = 0 dan panel atas tepat di bawahnya.

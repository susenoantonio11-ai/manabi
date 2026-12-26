# Panel menu atas dan Daily Conversation Class

Diminta user 2026-12-26 13:21 WIB. Berlaku di semua halaman karena header-nya satu (`LandingNav`).

## Isi menu

| Menu | Isi |
| --- | --- |
| Beranda | `/` |
| Program | 1. Introduce to Japanese, 2. Vocabulary Master Class, 3. Kanji Master Class, 4. Grammar Master Class, 5. Reading Master Class, 6. Daily Conversation Class |
| Fitur | Smart Classroom (`/#jam1`), Smart Exam Room (`/exam`), Artikel & Bacaan (`/practice/reading/library`), Kanji Flashcard dan Vocabulary Flashcard (tab Latihan di `/kanji/learn` dan `/vocabulary/learn`), AI Study Assistant (`/tutor`, bertanda Baru) |
| Tsunagu | `/#filosofi` |

- Simulasi Ujian yang berdiri sendiri dihapus dari menu, halamannya tetap ada sebagai Smart Exam Room.
- Study Planner, Analitik Belajar, dan Media Library keluar dari Fitur. Ikon analitik dan keranjang di kanan tidak diubah.
- Persiapan & Simulasi Ujian JLPT dan JFT tidak ada di menu Program, tetapi tetap ada di beranda, bagian bawah halaman, dan pencarian.

## Desain

Menu di kiri setelah logo, alat di kanan. Halaman aktif ditandai garis merah di tepi bawah. Panel Program dan Fitur berisi huruf Jepang
(AI Study Assistant memakai foto Sensei), nama, dan satu baris keterangan. Di bawah 1280 px menunya masuk ke tombol tiga garis.

## Pemberitahuan (user 2026-12-26 13:37 WIB)

Lonceng tampil untuk akun yang sudah masuk. Isinya kartu yang perlu diulang (`/cards/stats`), program yang menunggu pembayaran, dan masa
aktif yang habis dalam 14 hari. Tidak ada isi berarti tertulis jujur, tanpa angka.

## Nama

"Choukai Master Class" menjadi "Daily Conversation Class", judul Jepangnya 日常会話クラス. Alamat, isi, dan data tidak berubah. Kata Choukai
tetap dipakai untuk bagian mendengar di ujian, Tambah Materi, dan rapor.

## Tes

`e2e/top-menu.mjs`: urutan, tujuan tautan, nama halaman, dan lebar header di tiga bahasa. Data akun ditiru, jadi tidak mengubah data.

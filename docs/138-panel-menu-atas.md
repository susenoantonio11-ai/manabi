# Panel menu atas dan Daily Conversation Class

> Tampilan panel atas dan baris kabar sudah diganti docs/143 (user 2026-12-26). Isi menunya tetap.

Diminta user 2026-12-26 13:21 WIB. Berlaku di semua halaman karena header-nya satu (`LandingNav`).

Desain C (satu baris ringkas, biru nila) dipilih user 2026-12-26 14:02 WIB dari tiga usulan.

## Isi

| Bagian | Isi |
| --- | --- |
| Baris kabar | Pengunjung: lima pelajaran pertama di beranda. Akun tanpa program: pilih program. Siswa: kartu yang perlu diulang, atau lanjutkan programnya |
| Jelajahi, Program | 1. Introduce to Japanese, 2. Vocabulary Master Class, 3. Kanji Master Class, 4. Grammar Master Class, 5. Reading Master Class, 6. Daily Conversation Class |
| Jelajahi, Fitur | Smart Classroom (halaman depan kelas dengan pilihan enam kelas, `SMART_CLASSROOM_HREF`, sejak 2026-12-27, dulu `/#jam1`), Smart Exam Room (`/exam`), Artikel & Bacaan (`/practice/reading/library`), Kanji Flashcard dan Vocabulary Flashcard (tab Latihan di `/kanji/learn` dan `/vocabulary/learn`), AI Study Assistant (`/tutor`, bertanda Baru) |
| Jelajahi, Tsunagu | `/#filosofi` |
| Pencarian | Kelas dan fitur, halaman kanji (`/library/kanji/[char]`), judul artikel. Enter membuka hasil pertama |

- Beranda dibuka lewat lambang MANABI.
- Analitik Belajar dan Program Saya ada di menu profil, ikonnya di header dihapus.
- Persiapan & Simulasi Ujian JLPT dan JFT tetap ada di beranda, bagian bawah halaman, dan pencarian.

## Desain

- Biru nila hanya di baris kabar dan tombol Jelajahi. Lambang dan tombol Daftar tetap merah.
- Huruf di kotak panel tebal (Noto Serif JP 900). AI Study Assistant memakai foto Manabi Sensei. Halaman yang sedang dibuka diberi latar biru muda.
- Baris kabar ikut tergulung, header tetap menempel. Yang ditutup tidak kembali, kecuali kartu ulangan di hari berikutnya. Tidak tampil di
  kelas, ujian, latihan, alat admin (`lib/focus-pages.ts`), login, dan daftar.
- Ponsel: baris kedua berisi Jelajahi dan pencarian. Pilihan bahasa dan tombol Masuk ada di bagian bawah panel Jelajahi.
- Tulisan panel di ponsel sedikit lebih kecil daripada di komputer (user 2026-12-26 14:18 WIB), paling kecil 12 px. Huruf yang diketik di pencarian tetap
  16 px supaya iPhone tidak memperbesar halaman.
- Tidak ada harga, klaim gratis, atau paket langganan, karena belum ditetapkan user.

## Pemberitahuan (user 2026-12-26 13:37 WIB)

Lonceng tampil untuk akun yang sudah masuk. Isinya kartu yang perlu diulang (`/cards/stats`), program yang menunggu pembayaran, dan masa
aktif yang habis dalam 14 hari. Tidak ada isi berarti tertulis jujur, tanpa angka.

## Nama

"Choukai Master Class" menjadi "Daily Conversation Class", judul Jepangnya 日常会話クラス. Alamat, isi, dan data tidak berubah. Kata Choukai
tetap dipakai untuk bagian mendengar di ujian, Tambah Materi, dan rapor.

## Tes

`e2e/top-menu.mjs`: urutan, tujuan tautan, pencarian, baris kabar, lonceng, nama halaman, dan lebar header di tiga bahasa. Data akun ditiru, jadi tidak mengubah data.

Sejak docs/139, di bawah kartu Tsunagu ada bagian About MANABI: Kurikulum, Mengapa MANABI hadir, Sumber & Lisensi (`ABOUT_LINKS`).

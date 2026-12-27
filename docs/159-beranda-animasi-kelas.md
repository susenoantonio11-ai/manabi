# 159. Beranda dengan animasi Smart Classroom dan shinkansen

Diminta user 2026-12-27 18:11 WIB karena video kelas di beranda masih memakai papan lama. Setelah lima putaran desain, 18:51 WIB: "kerjakan halaman beranda", dengan foto Sensei seperti di gambarnya, judul berhuruf kuas seperti "Sekarang giliranmu!", dan animasi kereta shinkansen. Menggantikan isi beranda di docs/143.

> Garis lima stasiun dan arah keretanya sudah diganti, lihat docs/164.

## Isi

| Bagian | Isi |
|---|---|
| Kota | Judul berhuruf kuas, layar besar berisi animasi Smart Classroom, shinkansen di garis lima stasiun. Setelah login tampil sapaan Jepang |
| Program (`#program`) | Delapan kartu: enam kelas, lalu persiapan JLPT dan JFT. Gambarnya contoh isi pelajaran, tanpa kartun |
| Papan tulis (`#jam1`) | Pengunjung menulis あ, 木, 休, setiap goresan dinilai (KanjiVG), dengan tiga kata per huruf |
| Menit belajar | 10, 25, 45 menit di papan jadwal keberangkatan, susunannya dari `class-plan.ts` |
| Smart Exam Room (`#jam5`) | Satu contoh soal dan kartu ujian dari `exam-format.ts` |
| Tanya Sensei (`#sensei`) | Tiga contoh percakapan |
| Mengapa MANABI hadir (`#filosofi`) | Tetap |
| Penutup | "Sekarang giliranmu!" dan kertas tulis Jepang dengan tempat nama yang masih kosong |

## Animasi kelas

- Lima adegan dengan satu pola, 〜てしまいました: 説明 Sensei menjelaskan, 練習 siswa mengerjakan soal, コツ trik menjawab, 教材 membuka materi, 質問 bertanya lewat suara. Semuanya HTML dan CSS (`home-classroom.tsx`, `home-classroom.css`), jadi tajam di semua layar dan ikut bahasa situs.
- Adegan berganti saat shinkansen tiba di stasiun berikutnya (`onAnimationEnd` di `.ht-run`). Lama adegan di `SECONDS`. Menekan stasiun membuka adegannya, tombol jeda menghentikan semuanya, dan animasi berhenti saat tidak terlihat.
- Gaya dasar = keadaan akhir adegan, supaya "kurangi gerakan" menampilkan gambar yang lengkap. Nama animasi ditulis terpisah, karena pemadat CSS produksi mengubah `animation` tanpa nama menjadi `none`.
- Foto Sensei diam (aturan 35 dan 112). Video Sensei yang bergerak bisa dipasang akun official lewat Kelola Video (`home-classroom`), menggantikan animasinya.
- Halaman buku di adegan 教材 adalah contoh buatan sendiri, bukan salinan isi buku.

## Aturan

- Pita promosi dan panel atas selalu terlihat saat beranda digulung. Di ponsel baris Jelajahi dan pencarian ikut tergulung supaya layarnya tidak sempit. Halaman lain tidak berubah.
- Ukuran judul, jarak, dan kartu setara dengan `/smart-classroom` dan `/exam` (user 18:12 dan 19:09 WIB: jangan terlalu besar, jangan terlalu berdekatan).
- Tempat `home-film` dan `home-exam` tidak lagi ada di beranda dan Kelola Video, namanya tetap dikenal server.
- Tanpa harga, promo, jumlah siswa, testimoni, atau gambar AI. Contoh selalu ditandai contoh.

Dijaga `e2e/home.mjs` (320 sampai 1440 px, tiga bahasa), `e2e/top-menu.mjs`, dan `e2e/page-videos.mjs`.

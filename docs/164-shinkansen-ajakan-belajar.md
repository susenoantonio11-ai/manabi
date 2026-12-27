# 164. Shinkansen pembawa ajakan belajar

Diminta user 2026-12-27 21:18 WIB, desain disetujui dan disuruh kerjakan 21:42 WIB. Melengkapi docs/159 dan menggantikan garis lima stasiunnya.

## Isi

- Shinkansen berjalan dari kanan ke kiri di bawah layar besar. Kepalanya di depan, lalu tujuh gerbong berisi ajakan: Jepang, Indonesia, Vietnam, Khmer, Myanmar, Thailand, Inggris. Dua rangkaian yang sama menyambung tanpa henti.
- Salamnya mengikuti jam di perangkat pengunjung: pagi 04.00 sampai 10.59, siang 11.00 sampai 14.59, sore 15.00 sampai 17.59, malam 18.00 sampai 03.59. Halaman yang dibiarkan terbuka ikut berganti.
- Setiap bahasa punya warna tulisan sendiri (permintaan user 21:33 WIB, pengecualian dari aturan 1).
- Kotak biru dengan lima stasiun dihapus (user 21:32 WIB). Gantinya jembatan rel bertiang (`public/home/rail.svg`), kotanya terlihat di antara tiang.

## Cara kerja

- Isi dan salam: `home-train.tsx`. Gaya: `home.css` (`.ht-train`, `.ht-bridge`, `--b` = tinggi kota di bawah kaki layar).
- Lima adegan berganti sendiri lewat `.ht-clock`, animasi CSS tanpa gambar selama `SECONDS`. Tombol jeda menghentikan adegan dan kereta.
- Ajakannya tidak ikut bahasa situs dan tidak diterjemahkan browser. Pembaca layar hanya membaca satu rangkaian. Setelan "kurangi gerakan" membuat keretanya diam.
- Huruf Khmer, Myanmar, dan Thailand dari Noto Sans, hanya huruf yang dipakai (`public/home/NOTICE.md`). Kalimat berubah = buat ulang berkas hurufnya.
- Kalimat Vietnam, Khmer, Myanmar, Thailand, dan Inggris ditulis dengan bantuan AI dan belum diperiksa penutur aslinya.

Dijaga `e2e/home.mjs` (320 sampai 1440 px).

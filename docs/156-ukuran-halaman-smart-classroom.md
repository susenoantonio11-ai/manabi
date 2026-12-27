# 156. Ukuran halaman Smart Classroom

User 2026-12-27 14:36 WIB: halaman Smart Classroom (docs/154) terlalu besar, gambar orang dan lainnya minta dirapikan. Desain ukurannya disetujui 14:48 WIB. Buku kurikulum minta ditumpuk (14:49 WIB), dan bagian enam pintu minta dihapus karena pilihan kelas sudah ada di beranda (14:55 WIB).

## Yang berubah
- Panjang halaman di layar 1440 piksel dari 10.675 menjadi 5.270 piksel, di 390 piksel dari 13.016 menjadi 9.105 piksel. Di 1440 x 900 ruang kelasnya terlihat utuh tanpa menggulung.
- Bangku siswa di komputer memakai `desks-lebar.svg` (jaraknya lebih renggang), di ponsel tetap `desks.svg`. Pemandangan di `window.svg` tidak lagi keluar dari kaca.
- Tablet (821 sampai 1180 piksel) punya susunan sendiri: Sensei di bawah dua percakapan, 12 bahasa dalam dua baris.
- Enam pintu kelas dihapus dari `/smart-classroom` dan dari halaman depan setiap kelas. Tombol "Pilih kelasmu" menuju daftar program di beranda.
- Lima sampul buku ditumpuk dalam satu baris di atas satu papan kayu.
- Urutan (user 14:59 WIB): "Kamu bertanya, Sensei bertanya" berada tepat setelah "Setiap pola ada triknya".

## Pengujian
`node e2e/smart-classroom.mjs`, `node e2e/top-menu.mjs`, `node e2e/class-dashboard.mjs`.

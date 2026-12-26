# Beranda baru "/" (docs/107)

> Isi beranda ini sudah diganti docs/143 (user 2026-12-26). Catatan di bawah hanya riwayat.

Desain disetujui user 2026-12-25 01:24 WIB, menggantikan isi beranda di docs/56. Kanvas desain: "Desain beranda MANABI". Header, akun, dan pilihan warna dasar dari docs/56 tetap.

## Isi
Beranda = hari pertama di kelas. Pengunjung langsung mencoba lima jam pelajaran tanpa daftar ("Masuk kelas dulu, daftar belakangan.").

| Bagian | Isi |
|---|---|
| Layar pertama | Judul, pemandangan Fuji dengan momiji di kanan, jadwal lima kanji 聞書覚読試. Setelah login tampil sapaan Jepang dan tombol ke program |
| 1 Smart Classroom | Video ないでください, papan menulis poin pada detik saat diucapkan, subtitle tiga bahasa. Sensei tidak tampil di papan sebelum diputar |
| 2 Kanji | Goresan 行 bergerak sendiri dan asal-usulnya |
| 3 Kotoba | Kartu sepuluh kata yang berbalik sendiri, siswa bisa mengambil alih |
| 4 Berita | Dua kalimat Wikinews dengan hiragana, arti, dan suara |
| 5 Smart Exam Room | Video dan contoh hasil simulasi, sama dengan halaman JLPT dan JFT (docs/110) |
| Kartu hadir | Lingkaran memuat kanji pelajarannya (聞書覚読試, bukan angka), menjadi cap 済 setelah dicoba. Cap tersimpan di perangkat, tidak hilang saat dimuat ulang (user 2026-12-25 09:55 WIB) |
| Program, filosofi, bagian bawah | Poster gambar sendiri, tagline, tautan. Halaman yang belum ada ditulis "Segera" |

## Aturan
- Tanpa foto atau gambar AI di kartu program, tanpa testimoni, angka siswa, atau cerita pendiri karangan. Cerita dan foto pendiri dipasang setelah user mengirimnya.
- Teks di `home-text.ts` (ID, EN, JA), isi pelajaran di `home-data.ts`, gaya di `home.css`.
- Video lewat Kelola Video: `home-classroom` dan `home-exam`. Video pengganti tampil tanpa papan, subtitle, dan daftar bagian bawaan, karena detiknya tidak cocok.
- Sumber dan lisensi isi pihak lain ada di `/sources` (terbuka untuk tamu) dan `frontend/public/home/NOTICE.md`. Isi baru dari luar wajib ditambahkan di keduanya.

Tes: `e2e/home.mjs`.

## Perbaikan 2026-12-25

- Animasi goresan 行 diam di situs langsung karena pemadat CSS produksi mengubah `animation: 9s linear infinite` (tanpa nama) menjadi `animation: none`. Tulis `animation-duration`, `animation-timing-function`, dan `animation-iteration-count` terpisah bila nama animasinya dipasang dari komponen. `e2e/home.mjs` kini memeriksa gerakannya, jalankan pada hasil `npm run build`.
- Setelan "kurangi gerakan" di perangkat: kanji utuh dan diam, bergerak setelah tombol putar ditekan.
- Keterangan di bawah video Smart Exam Room memakai kalimat dari user (simulasi latihan, bukan ujian resmi, tidak berafiliasi dengan penyelenggaranya).
- Keterangan itu berada tepat di bawah pemutar video, supaya di ponsel terlihat bersama videonya (12px), bukan di bawah daftar bagian.

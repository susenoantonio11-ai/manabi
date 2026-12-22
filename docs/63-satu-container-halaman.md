# Satu container untuk semua halaman (2026-12-22)

Permintaan user: semua halaman harus presisi seperti halaman Dokkai (`/practice/reading`).

## Penyebab

- `globals.css` punya aturan khusus Course: `.manabi-app:has(.manabi-course) .manabi-main > div { max-width: none }`.
  Next (`cacheComponents`) menyimpan halaman sebelumnya di DOM dalam keadaan tersembunyi. Setelah siswa membuka
  `/course` lalu pindah ke `/kanji` atau `/grammar`, aturan itu masih cocok, sehingga isi melebar sampai tepi layar
  sementara judul dan header tetap di garis 90rem. Bila halaman dibuka langsung, masalahnya tidak terlihat.
- Course sendiri memakai lebar penuh, Program memakai padding dua kali, landing page memakai 78rem, Hafalan 1360 px,
  dan Setting 42rem. Judul halaman dan isi berbeda 8 px pada lebar layar 640 sampai 760 px.

## Aturan

| Token | Nilai |
| --- | --- |
| `--mnb-page-max` | 90rem (termasuk jarak tepi) |
| `--mnb-page-gutter` | 1.5rem, di bawah 640 px 1rem |

Pemakai token: `.manabi-main` (isi semua halaman aplikasi), `.mnb-scene` (judul halaman), `.lp-wrap` (header dan landing
page). Halaman tidak boleh mengatur lebar atau padding samping sendiri, dan tidak boleh memakai `:has()` untuk mengubah
`.manabi-main` atau `body`.

Pengecualian: banner CTA landing page tetap maksimal 1085 px di tengah (batas ketajaman gambar), Login dan Daftar memakai
kartu sendiri tanpa header aplikasi.

## Pemeriksaan

`e2e/layout-container.mjs` mengukur tepi kiri dan kanan isi terhadap header, dibuka langsung dan lewat perpindahan dari
`/course`, serta memastikan tidak ada geser samping.

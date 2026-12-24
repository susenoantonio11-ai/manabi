# 74. Lambang dan tagline baru MANABI (user 2026-12-23)

> Lambangnya sudah diganti pada 2026-12-25, lihat docs/108. Wordmark dan tagline di sini masih berlaku.

Acuan: `docs/design/brand-2026-12-23/reference-lockup.png` (gambar user) dan paket `manabi_brand_kit` di folder yang sama.
Menggantikan lambang 学び, wordmark navy, garis lengkung merah, tagline Inggris, dan 学び続ける、成長する.

## Isi
- Emblem, wordmark, dan tagline ditelusuri menjadi SVG langsung dari gambar user (`trace_logo.py`), jadi tajam di semua ukuran.
- Komponen tunggal `ManabiLogo`/`ManabiMark`. Semua perbandingan ukuran mengikuti gambar, diatur satu variabel `--mnb-mark`.
- Header HP: tagline selalu terlihat (user 2026-12-25), dipecah dua baris 日本語のその先へ、 dan もっと広い世界へ。, paling kecil 10px. Aturan lama yang menyembunyikannya sudah dihapus.
- Favicon, ikon PWA, apple-touch-icon, dan gambar pratinjau tautan (`og-manabi-maple.jpg`) dibuat ulang. `?v=` pada ikon memaksa browser mengambil yang baru.
- Lambang di dalam gambar juga diganti: kartu JLPT dan JFT, kartu Take a Simulation Exam, banner CTA (tagline), video panduan Smart Classroom. Bagian lain gambar tidak diubah.
- Email pendaftaran memakai tagline baru.

## Tidak berubah
- Ruang Smart Classroom tetap tanpa lambang dan tagline (aturan 35).
- Nama situs di judul tab tetap "MANABI 学び" (nama, bukan lambang).

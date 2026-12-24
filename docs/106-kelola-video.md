# Kelola Video untuk akun official (docs/106)

Permintaan user 2026-12-24 23:08 WIB: akun official bisa memasukkan video baru, dari menu profilnya, untuk semua halaman yang punya video.

## Pemakaian
Menu profil > Akun Official > Kelola Video (`/resources/page-videos`, hanya role admin, backend juga menolak selain admin).

| Tempat | Halaman |
|---|---|
| Smart Classroom dan Smart Exam Room di beranda | `/`, docs/107 |
| Video demo halaman JLPT | `/course/jlpt`, pemandangannya tidak berubah |
| Video panduan semua kelas | halaman awal semua kelas |
| Khusus satu kelas (10 tempat) | menggantikan video semua kelas hanya di kelas itu |

- Pilih berkas, lihat dulu, pilih gambar sampul, tekan "Tayangkan sekarang". Langsung tampil untuk semua pengunjung, tanpa deploy.
- Video lama tetap tersimpan: bisa ditayangkan lagi atau dihapus. Video yang sedang tayang tidak bisa dihapus. Video bawaan selalu bisa dipakai lagi.
- Video pembahasan Sensei hanya didaftar di sini dan ditautkan ke Add Material, supaya papan, subtitle, dan persetujuannya tidak terlewati.

## Teknis
- Berkas di S3 server, metadata di tabel `page_videos`, satu baris aktif per tempat (indeks unik).
- `GET /site/videos` publik. Alamat `/site/videos/{id}/file` mengalihkan ke alamat bertanda tangan yang baru setiap kali diputar. Video yang tidak tayang tidak terbuka untuk umum.
- Format: MP4 atau MOV dengan gambar H.264, atau WebM, paling besar 250 MB. HEVC dan ProRes ditolak di browser dengan alasan, karena tidak bisa diputar di semua perangkat siswa.
- Halaman memakai `usePageVideo()` (`lib/page-videos.ts`). Halaman baru yang punya video wajib menambah tempatnya di `SLOTS`, `Slot` (`schemas/page_video.py`), dan `pageVideos.slot` di locales.

Tes: `backend/tests/test_page_videos.py`, `e2e/page-videos.mjs`.

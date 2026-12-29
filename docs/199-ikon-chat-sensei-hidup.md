# 199. Ikon chat マナビ先生 yang hidup

Permintaan user 2026-12-29 07:03 WIB: ikon chat Sensei dibuat live. Dibaca sebagai: ikonnya terlihat hidup, bukan foto diam.

- Satu isi tombol untuk semua halaman dan ruang kelas: `SenseiLive` (`components/tutor/sensei-live.tsx`, `sensei-live.css`).
- Fotonya bernapas pelan dan miring sebentar setiap 7 detik, tiga titik mengetik di lambang chat merah, dan titik hijau berdenyut.
- Titik hijau berarti `GET /site/sensei` menjawab `configured: true`. AI mati atau server tidak menjawab = tanpa titik hijau dan tanpa gerakan. Ditanyakan sekali selama tab terbuka.
- Yang bergerak seluruh fotonya. Wajahnya tidak diubah, tanpa kedipan atau mulut buatan.
- Hanya `transform` dan `opacity`. Berhenti saat disorot atau difokuskan, dan diam bila perangkat meminta gerakan dikurangi.
- Ukuran, tempat, dan jendela chatnya tidak berubah.
- Dijaga `e2e/sensei-float.mjs`.

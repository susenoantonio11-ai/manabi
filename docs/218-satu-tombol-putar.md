# 218. Satu tombol putar di layar Pembahasan

Permintaan user (2026-12-31 08:30 WIB): tombol putar merah yang menutupi Sensei dihilangkan untuk semua, karena tombol putar sudah ada di kiri bawah.

- Tombol merah bulat (`.exp-start`) dihapus dari video Sensei (`explainer-video-player.tsx`) dan papan bersuara (`explainer-player.tsx`), di semua kelas dan di tinjauan Tambah Materi, komputer dan ponsel.
- Memutar, menjeda, dan mengulang hanya lewat tombol putar di baris bawah (`explainer-play`). Baris itu selalu terlihat sebelum video diputar dan saat dijeda.
- Dijaga `e2e/explainer-screen.mjs` di 1440, 390, dan 360 px.

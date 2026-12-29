# 199. Ikon chat マナビ先生 yang hidup

Permintaan user 2026-12-29 07:03 WIB: ikon chat Sensei dibuat live. Dibaca sebagai: ikonnya terlihat hidup, bukan foto diam.

- Satu isi tombol untuk semua halaman dan ruang kelas: `SenseiLive` (`components/tutor/sensei-live.tsx`, `sensei-live.css`).
- Fotonya bernapas pelan dan miring sebentar setiap 7 detik, tiga titik mengetik di lambang chat merah, dan titik hijau berdenyut.
- Titik hijau berarti `GET /site/sensei` menjawab `configured: true`. AI mati atau server tidak menjawab = tanpa titik hijau dan tanpa gerakan. Ditanyakan sekali selama tab terbuka.
- Yang bergerak seluruh fotonya. Wajahnya tidak diubah, tanpa kedipan atau mulut buatan.
- Hanya `transform` dan `opacity`. Berhenti saat disorot atau difokuskan, dan diam bila perangkat meminta gerakan dikurangi.
- Ukuran, tempat, dan jendela chatnya tidak berubah.
- Dijaga `e2e/sensei-float.mjs`.

## Sapaan di beranda

Permintaan user 2026-12-29 07:13 WIB: setiap ada orang masuk situs, di beranda, empat kalimat keluar satu per satu.

1. おはよう。。。！
2. 元気なの？
3. これから、一緒に勉強しようや！
4. 何か手伝いできることはあるの？

- Ditulis persis seperti dari user (`HOME_GREETING` di `sensei-float-text.ts`), selalu Jepang. Sekarang おはよう tampil sepanjang hari.
- Tampil sebagai tulisan di samping ikon, 2,8 detik per kalimat, dan 9 detik untuk kalimat terakhir. Ditekan = chat terbuka.
- Mulai lagi setiap situs dibuka atau dimuat ulang. Tidak diulang saat kembali ke beranda dari halaman lain, atau setelah pengunjung menutupnya atau membuka chat (selama tab itu terbuka).
- Hanya bila chatnya aktif. Ditahan selama disorot atau difokuskan.
- Halaman lain tetap memakai sapaan kecil yang lama, sekali saja.

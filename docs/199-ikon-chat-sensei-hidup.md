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

1. おはよう。。。！ (jam 4 sampai 10), こんにちは。。。！ (jam 11 sampai 17), atau こんばんは。。。！ menurut jam perangkat
2. 元気なの？
3. これから、一緒に勉強しようや！
4. 何か手伝えることはあるの？

- Kalimatnya dari user (`homeGreeting` di `sensei-float-text.ts`), selalu Jepang. Salam menurut jam dan 手伝える disetujui user 07:47 WIB.
- Tampil sebagai tulisan di samping ikon, 2,8 detik per kalimat, dan 9 detik untuk kalimat terakhir. Ditekan = chat terbuka.
- Mulai lagi setiap situs dibuka atau dimuat ulang, lalu diulang setiap 2 menit selama beranda terbuka (user 08:20 WIB, `REPEAT_MS`), dihitung dari kalimat pertama ke kalimat pertama berikutnya. Kembali ke beranda dari halaman lain tidak mempercepatnya.
- Berhenti setelah pengunjung menutupnya atau membuka chat, selama tab itu terbuka. Pembaca layar hanya membacakan putaran pertama.
- Hanya bila chatnya aktif. Ditahan selama disorot atau difokuskan.
- Halaman lain tetap memakai sapaan kecil yang lama, sekali saja.

## Baris alat ruang kelas di ponsel berbahasa Inggris

Participants, Dictionary, Assignments, dan Note dulu lebih lebar dari layar, sehingga ikon chat terdorong keluar. Sampai 520 px nama alat berbahasa Inggris sekarang di bawah ikonnya. Bahasa Indonesia dan Jepang tidak berubah.

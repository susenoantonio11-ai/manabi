# 247. Sensei terlihat sejak awal di tab Pembahasan

Lanjutan docs/246 (laporan user 2027-01-02 09:14 WIB: Pembahasan masih lama tampil).

## Penyebab
Rekaman 〜おかげで dibuka dengan gambar kosong selama 1,76 detik, padahal suaranya sudah berbunyi. Pemutar menggambar bingkai
kosong itu, jadi Sensei tidak tampak sebelum tombol putar ditekan dan baru muncul hampir dua detik sesudahnya. Di mata siswa ini
terlihat seperti video yang belum termuat. Ukuran badan juga gagal dibaca karena bingkai pertamanya kosong.

## Perbaikan
`components/class/video-figure.tsx`: selama 4 detik pertama, bingkai yang kosong tidak digambar. Gambar pertama yang memuat Sensei
diambil dari pemutar terpisah dan ditampilkan diam sampai gambar aslinya datang. Posisi, suara, dan berkas videonya tidak berubah.
Rekaman yang tidak kosong di awal tidak melewati langkah ini.

## Tes
`e2e/explainer-screen.mjs` (`ONLY=blank`) di 1440 dan 360 px, dengan rekaman contoh yang awalnya kosong.

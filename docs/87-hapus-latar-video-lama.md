# 87. Penghapusan latar video HeyGen yang sudah terlanjur diunggah

Permintaan user (2026-12-23 19:22 WIB): video HeyGen yang terlanjur berlatar putih harus benar-benar berubah menjadi tanpa latar,
contohnya ～てもいいですか (N4).

## Penyebab

- Rekaman ～てもいいですか (1080x1920) berisi bidang putih yang diapit pita hitam di atas dan bawah. Warna latar dibaca dari tepi
  gambar, jadi yang terbaca hitam. Yang dihapus hanya pita hitamnya, bidang putihnya tertinggal.
- Video berlatar hitam memakai batas yang sama dengan latar putih, jadi rambut, headset, dan jas gelap ikut terkikis.

## Cara kerja sekarang (`worker/sensei_video.py`, `LOOK = 4`)

1. `panel()` memotong pita polos di tepi gambar. Pita kiri, kanan, dan atas hanya dipotong bila baris sesudahnya hampir seluruhnya
   berbeda warna, supaya latar polos biasa tidak dianggap pita.
2. Warna latar dibaca dari titik di luar badan, bukan hanya dari tepi gambar.
3. Latar hitam memakai aturan sendiri (`_black`): batas sangat ketat, sela antarhelai rambut ditutup, celah headset dan
   mikrofon tetap terbuka. Celah hanya dibuka bila dipisahkan bando atau gagang tipis dari latar (diukur di dua video asli: celah
   3 sampai 12 piksel, sedangkan hitam di rambut, mulut, dan lengan jas selalu di atas 26), jadi rambut dan mulut tidak berlubang.
4. Sesudah dihapus, sisa latar di luar badan diukur. Lebih dari 3% gambar = dianggap gagal dan tampil dalam bingkai, bukan
   ditayangkan setengah bersih.

## Video lama

Video dengan `look` di bawah versi sekarang diproses ulang dari berkas aslinya tanpa unggah ulang. Prosesnya dimulai saat Add Material
dibuka, lalu berlanjut sendiri sampai semua video selesai (`refresh_old` dipanggil lagi setiap satu video selesai), selama worker sudah
versi baru. Versi perbaikan menunggu video asalnya. Teks, papan, dan status tayang tidak berubah. Antrean tetap rendah (docs/77).

Bila rekaman aslinya sudah dihapus dan yang tersisa hanya versi perbaikannya, gambar diambil dari hasil yang ada (`picture()`, separuh
atas), karena latar yang dulu tertinggal masih ada di situ. Suara, teks, dan perbaikannya tidak berubah. Berkas itu satu-satunya,
jadi hanya diganti bila hasil barunya benar-benar bersih dan dibuat worker versi sekarang.

Batas percobaan (`MAX_REDO`) dihitung ulang setiap versi `LOOK` berhasil.

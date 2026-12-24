# Perbaikan gestur tangan yang kaku (docs/95)

Permintaan user 2026-12-24 08:09 WIB: video hasil HeyGen yang gestur tangannya kaku dimasukkan ke MANABI, lalu diperbaiki mengikuti gaya video yang sudah ada.

## Alur
1. Video diunggah seperti biasa di Add Material, atau dipilih dari daftar.
2. Kartu "Gestur dan ekspresi Sensei" menyebut berapa bagian yang kaku (docs/83). Tombol "Perbaiki gestur tangan" ada di sana, juga bila gesturnya belum terbaca.
3. `POST /admin/explainer-videos/{id}/repair` membuat versi baru: suara diambil dari video asal, ucapan dan papan disalin. Belum memakai saldo.
4. Admin memilih gerakan. Rentang bagus terpanjang dipilih lebih dulu. Biaya terlihat, lalu admin menekan Buat video.
5. HeyGen menyesuaikan mulut dengan suara asal (jalur docs/82). AI Worker hanya menghapus latar (`picture_only`), papan tidak disusun ulang.
6. Versi baru menunggu persetujuan admin. Video asal tetap ada dan tetap tayang sampai versi baru disetujui.

## Keputusan
- Seluruh video diganti, bukan hanya detik yang kaku. Letak badan dan tangan di dua rekaman tidak sama, jadi sambungan di tengah kalimat akan terlihat melompat.
- Gerakan dari video dasar diulang maju dan mundur, jadi tidak terikat ke kata tertentu. Avatar HeyGen tetap bisa dipilih, tetapi gerakannya baru dan bisa kaku lagi.
- Kalimat di hasil perbaikan tetap bisa diperbaiki (docs/70).

## Belum terbukti
Belum pernah dijalankan di HeyGen sungguhan, karena memakai saldo user.

## Hasil tidak berubah (laporan user 2026-12-24 14:07 WIB, ～ことになる)
Dibaca di server: perbaikannya tidak pernah selesai, dan video dasarnya adalah video itu sendiri.
- Video asal, induknya, video dasar yang dulu dipakai, dan berkas yang sama tidak lagi ditawarkan sebagai sumber gerakan (`_own_moves`, `GET /bases?repair=`), dan server menolaknya. Kiriman lama yang terlanjur memakainya kembali bisa dipilih ulang sebelum saldo terpakai.
- Unggahan ke HeyGen dulu bisa menggantung tanpa batas, lalu diambil alih proses lain dan berulang tanpa pesan. Sekarang: 30 detik tanpa kemajuan atau 400 detik total = dicoba lagi dengan nomor kiriman baru, berkas yang sudah sampai tidak dikirim ulang, proses yang masih bekerja menandai dirinya (`_hold`), gangguannya tampil di halaman, dan setelah 8 kali gagal kembali menjadi naskah.

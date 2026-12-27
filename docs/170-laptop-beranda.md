# 170. Laptop 3D di beranda

Diminta user 2026-12-28 00:48 WIB (pengganti kotak papan untuk video beranda), kontrol seperti YouTube 00:59 WIB, laptop nyata serong ke kanan 01:06 WIB, disetujui dan disuruh kerjakan 01:14 WIB. Mengganti kotak biru bertiang di docs/159 dan docs/164.

## Keputusan

- Layar besar di beranda = laptop 3D serong ke kanan, jaraknya dari shinkansen lega. Kotak biru dan dua tiangnya dihapus.
- Kontrolnya seperti YouTube: biasanya hanya garis merah tipis dan tombol "Nyalakan suara". Putar, suara, waktu, dan layar penuh muncul saat kursor bergerak, layar diketuk, atau dijeda.
- Tidak dipilih user: papan peron, TV besar, teater kertas, layar polos.

## Cara kerja

- `home-laptop.tsx`: badan laptop satu gambar (`public/home/laptop-besar.webp`, ponsel `laptop-kecil.webp` yang lebih menghadap ke depan), layarnya HTML biasa (`.ht-pic`) yang dimiringkan dengan transform CSS dalam satuan `cqw`, jadi pas di semua lebar tanpa JavaScript.
- Gambarnya model sendiri tanpa merek, dirender Blender (`docs/design/home-laptop/laptop.py`, lalu `potong.py` yang mencetak nilai CSS-nya). Sudut atau ukuran berubah = render ulang dan salin nilainya, jangan diubah dengan tangan.
- Isinya tetap: animasi lima adegan, atau video dari Kelola Video (`home-classroom`). Tombol suara, waktu, dan layar penuh hanya muncul bila ada video.
- Video mulai tanpa suara dan berulang. Suara dinyalakan pertama kali = diulang dari awal. Selesai dengan suara = kembali berulang tanpa suara.
- iPhone: layar penuh memakai pemutar bawaannya, dan besar suara diatur dengan tombol ponsel.

Dijaga `e2e/home.mjs` (320 sampai 1440 px).

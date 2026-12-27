# Sumber gambar, video, dan suara beranda (docs/159, docs/164)

| Berkas | Sumber |
|---|---|
| `town.webp` | Kota digambar MANABI dengan kode, tanpa gambar AI. Shinkansen di beranda juga digambar dengan kode (`home-train.tsx`) |
| `laptop-besar.webp`, `laptop-kecil.webp` | Laptop rancangan MANABI tanpa merek, model 3D dibuat dengan kode dan dirender Blender (`docs/design/home-laptop/`) |
| `rail.svg` | Jembatan rel digambar MANABI dengan kode |
| `train-khmer.woff2`, `train-myanmar.woff2`, `train-thai.woff2` | Sebagian huruf [Noto Sans Khmer, Noto Sans Myanmar, dan Noto Sans Thai](https://github.com/notofonts), Copyright 2022 The Noto Project Authors, [SIL Open Font License 1.1](https://openfontlicense.org), hanya huruf yang dipakai di gerbong shinkansen. Kalimatnya berubah = buat ulang dengan `pyftsubset` |
| `genko-font.woff2` | Sebagian huruf [Yuji Boku](https://github.com/Kinutafontfactory/Yuji), Copyright 2021 The Yuji Project Authors, [SIL Open Font License 1.1](https://openfontlicense.org), hanya huruf yang dipakai di kertas tulis penutup beranda |
| `sensei.webp`, `sensei-welcome.webp`, `sensei-ask.webp`, `sensei-smile.webp` | Foto diam dari video Sensei milik MANABI, tiga yang terakhir tanpa latar |
| `sensei-besar.webp`, `sensei-besar-480.webp` | Foto `sensei.webp` yang sama, diperbesar 3 kali dengan [EDSR](https://github.com/Saafke/EDSR_Tensorflow) (Apache License 2.0) dan latarnya dihapus |
| `smart-exam-room.mp4` | Video animasi buatan MANABI (docs/109), dipakai di halaman JLPT dan JFT: gambar digambar sendiri dengan kode, layar ujian = rekaman MANABI dengan soal dan data contoh, Sensei = cuplikan video Sensei MANABI, narasi mesin suara Supertonic 3, musik ditulis sendiri dan dimainkan dengan soundfont FluidR3 GM (Frank Wen, lisensi MIT) |
| `smart-exam-cover*.webp` | Sampul video buatan MANABI (docs/110): lambang, wordmark, dan tagline resmi di atas kertas washi yang digambar dengan kode. Tulisan "Sekarang giliranmu!" memakai huruf Kaushan Script (Impallari Type, SIL Open Font License 1.1) |

Judul layar pertama dan "Sekarang giliranmu!" di beranda juga memakai huruf Kaushan Script. Foto pihak ketiga dari Pinterest tidak dipakai di sini.

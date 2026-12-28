# 175. Tambah Materi yang ringkas

Diminta user 2026-12-28 08:14 WIB: ukuran, layout, dan ikon Tambah Materi jangan terlalu besar. Desainnya disetujui 13:06 WIB.
Hanya tampilan yang berubah. Isian, tombol, alur, dan API di docs/131 sampai docs/134 tetap.

## Ukuran

- Judul satu baris 25 px. Lima alat di kanan judul 34 px (ponsel 38 px), hanya ikon. Namanya muncul saat disorot atau difokus.
- Empat meja = tab tulisan tipis dengan garis bawah merah.
- Nama bagian di kiri, isiannya di kanan. Pilihan dan isian 34 sampai 36 px, garis tipis, yang dipilih biru nila.
- Kartu 教材票, 問題票, 動画票 selebar 272 px dengan satu tombol merah 40 px. Tiga langkah Proses, Tinjau, Terbitkan selalu tertulis,
  keterangannya hanya di langkah yang sedang jalan.
- Semua materi dua kolom di komputer: yang menunggu dan daftar di kiri, persediaan soal, penjelasan jawaban, dan コツ di kanan.
- Ruang tinjau soal, kuis, penjelasan, コツ, naskah, dan video memakai ukuran yang sama. Edit papan di Smart Classroom ikut, karena
  memakai `video-desk.css`.
- Ponsel: isian 16 px supaya iPhone tidak memperbesar halaman, tanpa geser samping di 360 px.

## Tempat gayanya

`material-desk/material-desk.css` dan `video-desk.css`, semuanya di bawah `.tm`. Warna latar halaman tetap dari situs (aturan 34).

Dijaga `e2e/add-material.mjs`.

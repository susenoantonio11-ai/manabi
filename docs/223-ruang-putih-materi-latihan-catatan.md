# 223. Ruang putih untuk Materi, Latihan, dan Catatan

Diminta user 2026-12-31 18:30 sampai 18:42 WIB, design disetujui 18:45 WIB ("oke setuju ketiga design itu").

## Keputusan user

- Materi, Latihan, dan Catatan cukup layar utama, tanpa dinding orang-orang. Dinding peserta hanya ada di Pembahasan.
- Latar putih. Biru tua hanya sedikit, sebagai aksen.

## Yang dipasang

- Latar ruang putih, layar utama berupa kartu putih bergaris biru tua `#0a2a72` di atasnya. Dinding batu dan bingkai TV di tab Materi tidak dipakai lagi.
- Tab Materi, Pembahasan, Latihan, Catatan berbentuk kapsul, yang dibuka biru tua.
- Di komputer (821 px ke atas) baris atas berisi nama Smart Classroom, Kembali, tab, lalu waktu dan kelas dalam satu kapsul. Alat ruang kelas (layar penuh, Peserta, Kamus, Tugas, Catat, Tambah Materi, Pengaturan, Keluar) pindah ke satu baris tombol di bawah layar.
- Tab Materi: lima langkah めあて sampai まとめ menjadi kolom Alur di kiri layar, tombol Roadmap di sampingnya membuka panel kategori. Selama panel kategori atau panel alat terbuka, langkahnya kembali menjadi baris di bawah layar. Pindah langkah, Daftar materi, dan tombol lanjut merah ada di baris tombol bawah.
- Latihan dan Catatan: isi dan fiturnya tidak berubah, tampil di kartu putih yang sama. Warna krem diganti abu sangat muda.
- Garis bawah (petunjuk Favorit dan keterangan suara) tetap ada, sekarang putih bertulisan hitam.
- Ponsel: susunan lama, dengan layar putih bergaris biru tua dan tab kapsul.

## Yang tidak berubah

- Pembahasan: ruang terang untuk video seluruh badan (docs/221) dan papan tulis lama untuk video setengah badan.
- Merah lambang `#D00206` hanya untuk tombol lanjut dan Simpan.

## Kode

- `frontend/src/components/class/room-dock.ts`: tempat langkah dan tombol lanjut yang diisi papan.
- `class-room.tsx`: baris atas putih, kolom Alur, baris tombol bawah.
- `class-board.tsx`: langkah dan tombol lanjut dipindahkan ke tempat itu bila tersedia.
- Gaya hanya di akhir `studio.css` (bagian "Ruang putih").

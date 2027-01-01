# Tab Materi dan Latihan di ruang neon

Diminta user 2027-01-01 08:38 WIB ("untuk material dan practice yang ada di classroom suasananya harus seperti exam room"), layar Materi diganti putih
09:01 WIB ("ganti warna putih"), disetujui 09:07 WIB ("setuju. tapi font size nya harus ramping tidak boleh terlalu besar!").

- Tab Materi dan Latihan di semua kelas (enam kelas, JFT, buku JFT, Materi dari Sensei) memakai ruang yang sama dengan `/exam`: plafon putih, garis biru bercahaya, lantai neon.
  Gayanya hanya di `components/class/class-neon.css`, aktif lewat kelas `.nr` yang dipasang `class-room.tsx`.
- Layar Materi dan Daftar materi berupa halaman PUTIH bertulisan hitam. Roadmap, Alur, dan baris tombol tetap neon.
- Latihan: pilihan jenis dan jumlah soal di layar biru, halaman soal putih, nomor soal di kertas titik-titik timbul. Emas menandai yang dipilih dan tombol utamanya.
- Huruf ramping: judul pola paling besar 26 px (ponsel 22 px), isi papan 14 px, kalimat soal 17 px, tombol 13 px.
- Pembahasan tidak berubah, Catatan tetap ruang putih (docs/223).
- Isi papan masih memakai pembalik warna layar TV (`--tv-ink`), jadi warna di dalam papan ditulis kebalikannya: `#fff` tampil hitam.
- Ikut diperbaiki: tombol hitam tanpa tulisan di papan interaktif, tombol Tambah Materi yang menimpa alat lain di tablet, kolom samping Daftar materi yang bertumpuk di tablet,
  dan halaman yang lebih tinggi 2 sampai 4 px dari layar.

Dijaga `e2e/class-room.mjs`, `e2e/class-tabs.mjs`, `e2e/material-practice.mjs`, dan `e2e/guest-room.mjs` sampai 360 px.

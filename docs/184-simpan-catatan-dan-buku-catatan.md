# 184. Tombol Simpan di Catatan dan Buku catatan di My Learning

Diminta user 2026-12-28 18:16 WIB, dirampingkan 18:27 WIB, disetujui 18:34 WIB. Acuan: `desain-simpan-catatan` (gambar 1 sampai 3).

## Tab Catatan di Smart Classroom

- Tombol merah **Simpan** paling atas di kolom kanan (ponsel: menempel di bawah layar, di kiri foto Sensei). Setelah ditekan menjadi **Tersimpan** dengan jam simpannya dan tautan "Lihat di My Learning". Ada tulisan baru = kembali menjadi Simpan.
- Ketikan dan coretan tetap tersimpan sendiri sebagai draf seperti sebelumnya, jadi tulisan yang lupa disimpan tidak hilang. Yang masuk ke My Learning hanya isi saat Simpan terakhir ditekan.
- "Simpan dan selesai" di langkah まとめ juga menyimpan. Pelajaran yang sudah selesai sebelum fitur ini dihitung sudah disimpan (migrasi).
- Catatan kosong tidak bisa disimpan, alasannya tertulis di bawah tombol.
- Panel kuning diringkas dan dipindah ke bawah tombol Simpan: nama modul, progres, berapa kali seminggu, tanggal selesai. Lalu daftar catatan dengan tanda "Tersimpan 28 Des" atau "Belum disimpan", dan riwayat. Catatan lain di daftar bisa disimpan tanpa membuka pelajarannya.
- Di komputer seluruh tab tepat satu layar dan garis hijau paling bawah terlihat. Yang panjang digulung di dalam buku dan daftarnya. Kertas Coret bebas memanjang sampai bawah halaman dan hanya menyisakan sekitar 0,5 cm (user 18:57 WIB). Petunjuknya ada di dalam kertas yang masih kosong. Lebarnya selalu 1200 dan panjangnya mengikuti layar, jadi bentuk coretan tetap sama di perangkat lain. Coretan yang lebih panjang dari layar diperkecil utuh, tidak terpotong.
- Saat dibuka, tab Catatan hanya menampilkan kertas coret (user 18:59 WIB). Halaman kiri (isi papan dan catatan ketik) dibuka lewat "Tampilkan catatan ketik" dan ditutup lewat "Sembunyikan", pilihannya diingat di perangkat (`manabi.notes.written`). Catatan lain tanpa coretan dan Buku catatan di My Learning selalu menampilkan tulisannya.
- Berlaku di semua kelas yang memakai ClassShell, juga JFT, Materi dari Sensei, dan papan berita. Tamu tetap tidak punya tab Catatan (aturan 136).

## Buku catatan di My Learning

- Bagian `#catatan` di antara Hari ini dan Program (`my-learning/notebook.tsx`): tab kelas dengan jumlahnya, pencarian judul dan isi catatan, daftar yang digulung, dan bukunya beserta coretan. Hanya dibaca.
- "Ubah catatan" membuka tab Catatan di pelajarannya, "Buka pelajaran" membuka papannya.
- "Catatan pelajaran" di Rak belajar menghitung catatan yang sudah disimpan dan menuju bagian ini.
- Coretan tidak ikut dicari karena tersimpan sebagai goresan.

## Belum termasuk

Catatan di ruang baca Artikel & Bacaan dan di Ruang Belajar tetap tersimpan di tempatnya dan tidak masuk Buku catatan.

## Server

- `class_notes.saved` (isi terakhir yang disimpan) dan `saved_at`, migrasi `e4f6a8c0b2d5`.
- `PUT /study/notes` menerima `save`. Aplikasi Android yang belum mengirimnya tetap berjalan, dan pelajaran yang ditutupnya ikut tersimpan lewat `finished`.
- `GET /study/notebook` (tanpa coretan) dan `GET /study/notebook/one?key=`.

## Uji

`e2e/save-notes.mjs`, `e2e/class-tabs.mjs`, `backend/tests/test_class_tools.py`.

# 207. Tinjau isi paket simulasi sebelum terbit

Diminta user 2026-12-30: paket masuk ke tahap tinjau dulu, dan semua bagiannya (Kanji, Kosakata, Grammar, Reading, Choukai) harus bisa dibaca sebelum terbit. Melengkapi docs/193, docs/198, dan docs/200.

## Yang berubah

1. **Tambah Materi > Semua materi > Paket simulasi**: setiap paket punya tombol **Lihat isi**. Halamannya (`?section=all&pack=<id>`) menampilkan semua soal per bagian dengan bacaan, gambar, potongan audio, kunci, dan pembahasannya. Tautan **Ubah soal** membuka soal itu di halaman ubah yang sudah ada.
2. **Terbitkan ke siswa** dan **Tarik ke tahap tinjau** ada di halaman yang sama, keduanya bertanya dulu. Menarik paket tidak menghapus soal atau nilai siswa.
3. Paket yang masih ditinjau ditandai "Ditinjau, siswa belum melihat", dan raknya terbuka lebih dulu.
4. Server: `GET /admin/exam-packs/{id}`, `PUT /admin/exam-packs/{id}/published`, dan `published` di daftar paket. Ketiganya hanya untuk akun official.
5. Audio paket yang masih ditinjau tidak bisa diterbitkan sendiri dari daftar Semua materi (409 `pack_in_review`), karena soal mendengarnya akan ikut terlihat siswa.

Status tinjau = koleksi paketnya tidak ditransfer ke Learning Material, jadi `visible_clause` hanya memperlihatkannya kepada pemiliknya. Tidak ada tabel atau kolom baru.

## Yang tidak berubah

- Unggah paket baru tetap langsung terbit (docs/193). Ganti isi paket tidak mengubah statusnya.
- Isi soal, kunci, gambar, dan audio tidak ada di repo.

## Uji

- `tests/test_exam_pack.py`: isi paket lengkap, siswa ditolak 403, siswa tidak melihat paket yang ditinjau, dan penggantian isi tidak menerbitkannya.
- `e2e/exam-pack.mjs` di 1440, 390, 360 px.

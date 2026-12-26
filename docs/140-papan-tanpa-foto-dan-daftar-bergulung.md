# Papan bersuara tanpa foto Sensei dan daftar yang digulung

Diminta user 2026-12-26 14:50 WIB, diperluas ke semua fitur 14:51 WIB.

## Papan bersuara (Narrative Board)

- Foto マナビ先生 dengan mulut bergerak dihapus dari papan bersuara, di Tambah Materi dan di halaman siswa.
- Papan memakai lebar penuh. Suara, tulisan papan, subtitle, dan tombol pemutar tidak berubah.
- Video Sensei dari HeyGen tidak berubah, termasuk gambar diamnya sebelum diputar.

## Daftar yang bisa bertambah panjang

Semua memakai satu aturan di `globals.css` (`.mnb-scroll`): tinggi paling banyak 26rem atau 62% layar, digulung naik turun, bilah
gulungnya selalu terlihat, dan judul kolom tabel tetap di atas. Daftar yang masih pendek tidak berubah. Tinggi lain hanya lewat `--scroll-h`.

| Halaman | Daftar |
| --- | --- |
| Tambah Materi | Video yang tayang, papan bersuara yang tayang, Perlu kamu lanjutkan, Semua materi, materi di folder tujuan |
| Alat official | Edisi buku kurikulum, Kelola Video, daftar Choukai, impor dokumen, riwayat impor grammar, File Manager |
| Semua kelas | Daftar materi, riwayat kelas |
| Kanji, Kosakata, Grammar, Reading | Modul, set kata, pola, bacaan, dan hasil pencarian |
| Smart Exam Room | Riwayat soal otomatis, pilih paket, hasil ujian, soal yang salah di Persiapan |
| My Learning | Absensi |
| Lainnya | Materi dari Sensei, daftar berita, berita di `/sources` |

Tidak diubah: isi pelajaran dan bacaan, kartu tinjauan soal, draf penjelasan, dan kuis (kartu isian yang tinggi, tetap per 10), Question
Bank (sudah berhalaman), dan daftar yang sudah bergulung (roadmap, catatan, kamus).

Dijaga `e2e/long-lists.mjs` (komputer dan ponsel 360 px) dan `e2e/explainer.mjs`.

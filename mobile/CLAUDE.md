# Aplikasi Android MANABI

Aturan tetap untuk folder `mobile/` (docs/144). Rancangannya disetujui user 2026-12-26 18:27 WIB. Aturan umum MANABI di `CLAUDE.md` akar tetap berlaku.

1. Tampilannya harus berbeda dengan web, tetapi server, akun, dan datanya sama. Bukan web yang dibungkus: jangan memakai WebView untuk halaman belajar.
2. Lima menu: 今 Hari ini, 路 Kelas (jalur kereta), 練 Latihan (kartu dan menulis dengan jari), Sensei, 私 Saya. Tanpa header, pencarian, baris kabar, dan footer dari web.
3. Papan Smart Classroom = papan nama stasiun HIJAU (pilihan J, user 18:52 WIB): hijau dan tekstur papan web, tulisan putih kapur, pilihan aktif kuning, garis biru nila dengan kotak merah di bawah, kota Jepang di belakang. Tanpa kayu. Gayanya hanya di `src/lesson/stage.tsx` (`SKIN`).
4. Smart Exam Room belum ada di versi pertama. iPhone ditunda user.
5. Isi pelajaran disalin dari web lewat `npm run content`, jangan ditulis tangan di `src/content`. Isi buku kurikulum tidak pernah ikut di aplikasi atau repo: diambil dari server sesuai hak akses siswa.
6. Tanpa internet: pelajaran yang pernah dibuka, kartu, dan menulis tetap jalan. Hasilnya masuk `outbox` dan dikirim saat tersambung.
7. Data milik siswa disimpan lewat `atom(..., true)` supaya ikut terhapus saat keluar atau akun dihapus.
8. Hapus akun wajib tetap ada di Saya > Akun (syarat Google Play).

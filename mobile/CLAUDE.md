# Aplikasi Android MANABI

Aturan tetap untuk folder `mobile/` (docs/145). Rancangannya disetujui user 2026-12-26 18:27 WIB. Aturan umum MANABI di `CLAUDE.md` akar tetap berlaku.

1. Server, akun, dan data sama dengan web, tampilannya kuning biru dan dibuat untuk ponsel. Bukan web yang dibungkus: jangan memakai WebView untuk halaman belajar.
2. Lima menu bawah: Beranda, Jelajahi, Classroom, Exam Room, dan 私 Profil di paling kanan. Menu jalur kereta versi 1.0 ditolak user, jangan dikembalikan.
3. Layar pertama = Kereta MANABI yang selalu bergerak (`ui/kereta.tsx`), pita promosi berisi program MANABI (tanpa harga, hanya hal yang benar), Explore kuning di kanan atas, pita biru di bawah. Foto Sensei hanya kecil di kartu sapaan みんな、一緒に日本語勉強しよや！ yang membuka chat, juga untuk tamu.
4. Chat Sensei mengambang di kanan bawah, bisa disembunyikan, dan tidak boleh menutupi tombol utama (`useLift`). Selama ujian tidak tampil.
5. Papan Smart Classroom = papan nama stasiun HIJAU (pilihan J, user 18:52 WIB): hijau dan tekstur papan web, tulisan putih kapur, pilihan aktif kuning, garis biru nila dengan kotak merah di bawah, kota Jepang di belakang. Tanpa kayu. Gayanya hanya di `src/lesson/stage.tsx` (`SKIN`).
6. Kepala ruang kelas tipis dengan ikon kecil bernama. Ikon besar dalam lingkaran ditolak user. Roadmap wajib ada di semua kelas.
7. Lembar jawaban ujian memakai kertas titik-titik krem yang sama dengan web (`ui/dots.tsx`).
8. Yang belum ada di aplikasi ditulis "terbuka di web", jangan disembunyikan atau dipalsukan. iPhone ditunda user.
9. Isi pelajaran disalin dari web lewat `npm run content`, jangan ditulis tangan di `src/content`. Isi buku kurikulum tidak pernah ikut di aplikasi atau repo: diambil dari server sesuai hak akses siswa.
10. Tanpa internet: pelajaran yang pernah dibuka, kartu, dan menulis tetap jalan. Hasilnya masuk `outbox` dan dikirim saat tersambung.
11. Data milik siswa disimpan lewat `atom(..., true)` supaya ikut terhapus saat keluar atau akun dihapus.
12. Hapus akun wajib tetap ada di Profil > Akun (syarat Google Play).
13. Reading di aplikasi wajib punya semua fitur Reading di web (user 20:54 WIB), dan Artikel & Bacaan wajib punya audio reader (user 21:13 WIB). Pembaca bacaan hanya satu, `app/baca/[id].tsx` dengan pemutar `lib/player.ts`, jangan membuat pembaca kedua. Menutup bacaan selalu menghentikan suaranya.
14. Smart Exam Room di aplikasi memakai hitungan, format, dan teks yang sama dengan web: teksnya lewat `npm run content`, hitungannya di `src/exam`. Tombol masuk ruang ujian hanya di kartu 受験票, pengaturan hanya Simpan lalu Tersimpan. Kunci jawaban tidak pernah ditampilkan sebelum server mengirimnya, jawaban dengan bantuan tidak pernah dihitung bisa sendiri, dan chat tidak tampil di ruang ujian.

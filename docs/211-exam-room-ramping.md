# 211. Exam Room yang ramping, tanpa banyak kotak, dan kepala berhuruf kanji

Diminta user 2026-12-30: 18:12 WIB (layout dan huruf semua halaman di dalam Exam Room terlalu besar), 18:50 WIB (lebih modern, jangan
banyak kotak), 19:09 WIB (tab kanji saja di kanan atas, judul kanji, bahasa sebagai ikon), 19:14 WIB "kerjakan", 19:15 WIB (tangga
dengar sebagai lambang di samping ikon bahasa).

## Yang berubah

- **Ukuran.** Huruf, tombol, dan jarak di `/exam`, `/exam/prep`, `/exam/study`, panel "Atur lebih rinci", ruang simulasi, ujian
  kelas, kuis, hasil, dan jendelanya diperkecil. Di ponsel tombol tetap paling kecil 40 px.
- **Tanpa banyak kotak.** Bingkai hitam 2 px diganti garis tipis krem (`#e2ddd0`, tombol `#d5cfbf`). Kotak di dalam kotak (pemutar
  audio, daftar nomor, kartu pelajaran, panel pilihan) menjadi panel polos `#faf6ec` tanpa bingkai. Buku soal tanpa bingkai luar.
  Pita "Ruang contoh" kuning muda tanpa bingkai.
- **Kepala Ruang Belajar dan Persiapan.** Judulnya kanji (`聴解 N2`, `文法 N3　対策`), nama biasa kecil di bawahnya dan di `title`.
  Tab kelas hanya kanji, tanpa garis pinggir, berbentuk kapsul di kanan atas sejajar judul (`.rb-side-head`). Nama alfabetnya tetap
  ada untuk pembaca layar (`sr-only`) dan saat disorot.
- **Bahasa terjemahan.** Kotak "Terjemahan ke" menjadi ikon bola dunia dengan kode bahasa (`.rb-lang`), sama dengan panel atas.
  Isinya tetap `<select>` 12 bahasa yang sama.
- **Tangga dengar.** Dengar dulu, Kata kunci, Naskah, Arti menjadi empat lambang (telinga, kunci, gulungan, terjemahan) di baris
  alat, di samping ikon bahasa. Syarat "setelah 1 kali" dan "setelah 2 kali" tidak berubah dan tertulis di `title`.

Semua fitur lama tetap ada. Tidak ada perubahan backend.

## Tes

`e2e/study-room.mjs` (235), `e2e/prep-page.mjs` (86), `e2e/exam-results.mjs` (63), `e2e/exam-setup.mjs` sampai 360 px.
Catatan lokal: tes yang memakai soal contoh JFT gagal bila database lokal punya paket JFT terbit, karena ruangnya memakai soal asli.

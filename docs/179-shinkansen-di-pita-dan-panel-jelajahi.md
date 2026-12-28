# 179. Shinkansen di pita pengumuman dan panel Jelajahi yang ringkas

Diminta user 2026-12-28 16:35 WIB, desain disetujui 16:39 WIB ("setuju, kerjakan").

## Shinkansen pindah ke pita pengumuman

- Kereta shinkansen di tengah beranda, gambar rumah, dan jembatan relnya dihapus. Bagian itu kuning polos, sama dengan warna di atasnya.
- Pita pengumuman di semua halaman sekarang berbentuk shinkansen yang berjalan dari kanan ke kiri di atas rel tipis. Setiap gerbong membawa satu pesan: salam sesuai jam perangkat (mengikuti bahasa situs), pengingat hari ujian, berita terbaru, pesan akun, Smart Exam Room, dan Tanya Sensei.
- Tulisan di gerbong hitam, penekanan biru nila, tombol kuning. Tombol jeda di kanan tetap ada dan pilihannya diingat di perangkat.
- Salam tujuh bahasa di gerbong lama dan huruf `train-*.woff2` dihapus. `town.webp` tetap dipakai halaman Introduce to Japanese dan Grammar Master Class.
- Kode: `landing-promo.tsx`, `.lp-promo*` di `landing.css`. `home-train.tsx` dan `rail.svg` dihapus.

## Panel Jelajahi

- Empat kolom tulisan: Kelas (enam kelas), Persiapan ujian (Persiapan & Simulasi Ujian JLPT dan JFT), Fitur (Smart Classroom, Smart Exam Room, Artikel & Bacaan, Kanji Flashcard, Vocabulary Flashcard, AI Study Assistant), lalu Tsunagu dan About MANABI.
- Kotak huruf kanji, foto Sensei di panel, dan tanda "Baru" dihapus. Sorotan kursor dan halaman yang sedang dibuka kuning muda, tanpa garis merah.
- Isi menu tetap hanya di `landing-menu.ts` (`PROGRAM_LINKS`, `EXAM_LINKS`, `FEATURE_LINKS`, `ABOUT_LINKS`).

## Tes

`e2e/top-menu.mjs` dan `e2e/home.mjs`.

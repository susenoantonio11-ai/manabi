# Reading Master Class (/practice/reading)

Disetujui user 2026-12-25 13:31 WIB ("kerjakan"), termasuk namanya. Konsepnya sama dengan Kanji (docs/112), Grammar (docs/113), dan
Vocabulary Master Class (docs/114). Menggantikan halaman utama Dokkai dan Dokkai Practice (docs/48).

## Halaman /practice/reading

1. Panel masuk Smart Classroom, satu-satunya papan hijau, berisi empat kata kunci bacaan berikutnya.
2. Kalimat panjang, intinya tetap satu: lima keterangan bisa dilepas, gambar jembatan dan terjemahannya ikut berubah.
3. Jawabannya ada di satu baris: lima kertas N5 sampai N1 dari bacaan kelas, siswa menekan baris yang menjawab.
4. Belajar dan latihan di satu kelas, contohnya satu cerita N4. Soal contoh selalu ditandai contoh.
5. Berita Jepang asli dengan menit terakhir siswa, dan kata yang disimpan siswa.
6. Hitungan jumlah huruf dalam 90 hari, memakai kecepatan siswa bila sudah diukur di Baca cepat.

Kode: `components/reading/reading-master-*.tsx`, `bridge-scene.tsx`, teks tiga bahasa di `reading-master-text.ts`.

## Kelas /practice/reading/class

- Parameter `level`, `lesson`, `tab`, `drill`, `room`, `exam`, `material`, `q`. Roadmap: Bacaan MANABI, lalu materi soal per sumber.
- 12 bacaan di `reading-lessons.ts` (N5 3, N4 3, N3 2, N2 2, N1 2), ditulis MANABI dengan bantuan AI, kecuali kalimat `n1-1` yang
  dikutip dari Wikinews (CC BY 4.0) tanpa diubah. Guru sebaiknya meninjau bacaan dan soalnya. Menambah bacaan cukup di berkas itu.
- Papan Bacaan Interaktif (`reading-live-board.tsx`): 読む, ことば, 指示語, 順番, 要点. Tanda selesai tersimpan di perangkat per akun.
- Tab Latihan: Soal JLPT dan JFT (Learning Materials kategori `reading`, kosong = status jujur), Baca cepat (huruf per menit, hasil
  di atas 1.500 ditolak), Kuis isi bacaan, Flashcard (kata tersimpan, kata yang perlu diulang, favorit).
- Pembahasan Sensei memakai kunci `readingLessonKey()`, dan bacaannya bisa dipilih di Add Material.
- Dashboard: bacaan per level, berita, akses cepat, tips, dan Materi dari Sensei.

## Tautan lama

`?level=jft`, `?level=N&material=`, dan `?q=` langsung membuka Soal JLPT dan JFT. `/practice/reading/library` tetap.

## Tes

`e2e/reading-master.mjs` (halaman, 12 bacaan di papan, kuis, baca cepat, soal ujian, copyright, tiga bahasa, 1440 dan 390).
`PART=tampilan` hanya memeriksa tampilan.

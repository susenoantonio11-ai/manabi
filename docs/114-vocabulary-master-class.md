# Vocabulary Master Class (/vocabulary)

Disetujui user 2026-12-25 12:12 WIB ("kerjakan"), termasuk namanya. Konsepnya sama dengan Kanji Master Class (docs/112) dan
Grammar Master Class (docs/113). User 12:15 WIB: bagian copyright di paling bawah harus sama dengan halaman lain, jadi halaman ini
memakai `HomeFooter` yang sama tanpa tambahan kalimat.

## Halaman /vocabulary

1. Panel masuk Smart Classroom, satu-satunya papan hijau, berisi empat kata pelajaran berikutnya.
2. Satu kata Indonesia, lima kata Jepang: pakai, buka, naik, main, jatuh.
3. Satu stasiun, lima kata per level N5 sampai N1. Gambar dan kalimat buatan MANABI.
4. Belajar dan latihan di satu kelas, contohnya kata 予約. Soal contoh selalu ditandai contoh.
5. Diulang sebelum lupa: kotak kata di set yang sedang dipelajari dan kata yang jatuh tempo (SM-2).
6. Hitungan tanggal selesai, diteruskan ke Study Planner.

Kode: `components/vocab/vocab-master-*.tsx`, `station-scene.tsx`, teks tiga bahasa di `vocab-master-text.ts`.

## Kelas /vocabulary/learn

- Roadmap: level, set 100 kata, pertemuan 10 kata. Parameter `level`, `set`, `word`, `tab`, `drill`, `room`, `exam`.
- Papan Kosakata Interaktif (`vocab-live-board.tsx`): 意味, 漢字, 例文, 使う, 勝負. Hasil 使う dan 勝負 masuk ke jadwal ulang.
  Jawaban benar hanya dicatat bila kata memang sudah waktunya diulang, supaya jaraknya tidak memanjang sendiri.
- Tab Latihan: Soal JLPT dan JFT (Learning Materials kategori `vocabulary`), Kuis cara baca, Kuis arti, Flashcard.
- Dashboard: pencarian, set per level, My Vocabulary (tambah kata, impor dan ekspor CSV, kata dari soal dan audio), progres.
- Membuka kata tidak mengubah statusnya, karena kata yang berstatus otomatis masuk ke My Vocabulary.

## Halaman lama

`/library/vocabulary` dihapus dan dialihkan: `?word=` dan `?tab=my` ke dashboard kelas, `?tab=study` ke Flashcard, sisanya ke
`/vocabulary`. API `/vocab/*` dan `/library/vocabulary` tetap.

## Arti kata kana yang tertukar

38 kata yang ditulis dengan kana saja sempat memakai arti kata lain yang bunyinya sama (いつ = five, はい = lung, ここ = nine).
Dibetulkan di `jlpt_vocab.json` memakai arti di daftar JLPT sumbernya, skrip pembuatnya ikut dibetulkan, dan database yang sudah
berjalan dibetulkan migrasi `f7b9d1e3a5c4`. Arti Indonesia buatan AI untuk kata itu dikosongkan supaya diterjemahkan ulang.

## Tes

`e2e/vocabulary-master.mjs` (halaman, kelas, papan, latihan, copyright, tiga bahasa, 1440 dan 390) dan `e2e/vocab.mjs`
(koleksi dan CSV).

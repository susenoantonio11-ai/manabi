# 171. Vocabulary Flashcard: kartu cincin kuning dan biru nila

Diminta user 2026-12-28 00:12 WIB, dengan syarat artinya bisa diterjemahkan ke bahasa pilihan siswa. Desain yang dipilih user (00:45 WIB, "kerjakan yang
ini aja lah") = putaran 3: kartu cincin 単語帳 seperti Kanji Flashcard, warna kuning dan biru nila beranda, dan layout yang lebih kecil. Papan stasiun
パタパタ (putaran 4 dan 5) tidak dipakai.

## Halaman `/vocabulary/flashcard`

Dibuka dari menu Jelajahi. Cara mainnya sama dengan [Kanji Flashcard](167-kanji-flashcard.md): kartu terbalik sendiri, Lupa dan Ingat, yang lupa muncul
lagi sampai diingat, hasil memakai jawaban pertama. Yang berbeda:

| Bagian | Isi |
| --- | --- |
| Paket | 50 kata per paket menurut urutan set di database, `KT-N5-01` dan seterusnya, lalu Paket Materi siswa `KT-N5-Materi.01` ([168](168-paket-materi.md)) |
| Arah kartu | Jepang ke arti, Arti ke Jepang, Dengar ke arti. Diingat di perangkat |
| Bahasa arti | 12 tombol di halaman awal dan pemilih kecil di kartunya, satu pilihan dengan [169](169-bahasa-arti.md) |
| Jawaban | Bacaan, kata, tombol Dengar, arti, contoh kalimat berfurigana dengan katanya ditandai, dan artinya. Kata tanpa contoh tidak diberi contoh karangan |

- "Arti ke Jepang" menunggu artinya siap sebelum waktunya berjalan. "Dengar ke arti" menunggu katanya selesai dibacakan.
- Keterangan dalam kurung di data (`じゅうたん (カーペット)`) ditulis kecil di bawah katanya.
- Flashcard di tab Latihan Vocabulary Master Class tetap ada, karena user tidak meminta menghapusnya.

## Suara

Hanya suara server, tidak pernah suara perangkat. Mati = ditulis jujur, dan bacaannya tampil. Yang dikirim ke mesin suara adalah bacaannya
(`services/word_speech.py`, kolom `say`), karena mesin salah membaca 371 dari 8.031 kata bila diberi kanjinya, dan membaca は di awal kata sebagai "wa".
Diperiksa pada semua kata itu dengan VOICEVOX 0.26.2, tidak ada lagi bacaan yang berbeda dengan data. Kata baru yang salah dibaca ditambahkan di sana.

## Jadwal ulang

Tidak ada jadwal kedua: jawabannya masuk `POST /vocab/study/grade` yang sama dengan kelas dan kuisnya. Kartu yang belum waktunya diulang tidak memajukan
jadwal bila dijawab Ingat.

API baru: `GET /vocab/flashcard/packs`, `GET /vocab/flashcard/study`, `GET /vocab/forgotten`, dan `srs.next_days`. Tidak ada migrasi.

## Kode

Bagian yang sama dipakai bersama, jangan disalin: `components/kanji/flashcard/` (`flashcard-play.tsx` putaran, `flashcard-run.ts` keadaan halaman,
`flashcard-parts.tsx` kepala dan hasil, `flashcard-box.tsx` paket). Yang khusus kosakata ada di `components/vocab/flashcard/`, teksnya lewat
`FlashTextContext`, gayanya `.vf` di `vocab-flashcard.css`.

Dijaga `e2e/vocab-flashcard.mjs` sampai 360 px dan `backend/tests/test_vocab_flashcard.py`.

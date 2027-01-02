# 244. Kanji & Vocabulary Master Class, satu program

User 2027-01-01 22:49 WIB: kanji dan kosakata dijadikan satu program ("gabung"). 2027-01-02 07:11 WIB: "kerjakan tetapi design harus
lebih ramping lagi. dan tautankan halaman lama ke halaman baru ini".

- Satu program, satu harga, dua jalur: Jalur Kanji (`/kanji/learn`) dan Jalur Kosakata (`/vocabulary/learn`). Kedua ruang kelas, progres,
  flashcard, dan latihannya tidak berubah, yang digabung nama dan pintunya.
- Halaman penjelasannya `/kanji-vocabulary` (`components/landing/kanji-vocabulary/`), terbuka untuk tamu, tiga bahasa. Isinya buku terbuka,
  isi kelas per level, dua jalur, jadwal ulang dan dua flashcard, lima jenis soal 文字・語彙, dan tiket kelas.
- Goresan 電, 車, 気, 話, 休 di buku dan 約 di kotak 書く ditulis satu per satu (`use-strokes.ts`, goresan KanjiVG di `strokes.json`),
  selalu bisa dijeda, dan langsung utuh bila perangkat meminta gerakan dikurangi.
- Alamat lama `/kanji` dan `/vocabulary` membuka halaman ini (`doorTarget`). Yang membawa level atau isi tertentu, misalnya
  `/kanji?level=3`, tetap langsung ke ruang kelasnya.
- Nama di menu Jelajahi, pencarian, beranda, `/promo`, paket, bagian bawah halaman, dan chat Sensei (12 bahasa) ikut menjadi satu:
  tujuh program, lima kelas. Nama hanya dari `KANJI_VOCABULARY_CLASS`, `KANJI_TRACK`, dan `VOCABULARY_TRACK`.
- Jumlah kanji, kata, dan sepuluh isi pertama setiap level ada di `kv-data.ts` dan dicocokkan ke server oleh tesnya. Urutan di kelas
  berubah = ubah juga di sana.
- Aplikasi Android masih memakai dua nama lama.

Dijaga `e2e/kanji-vocabulary.mjs` sampai 320 px.

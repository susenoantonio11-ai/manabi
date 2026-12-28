# 167. Kanji Flashcard: kartu cincin 単語帳

Diminta user 2026-12-27 22:08 WIB: halaman sendiri untuk Kanji Flashcard, tampilannya beda dengan Kanji Master Class, khusus untuk mengingat dengan
cepat, dengan gaya desain yang sekarang. Dari tiga pilihan, user memilih **A. Kartu cincin 単語帳** (22:15 WIB) dan menyuruh mengerjakannya
(22:16 WIB). Flashcard lama di tab Latihan Kanji Master Class dihapus atas perintahnya (22:17 WIB).

## Halaman `/kanji/flashcard`

| Bagian | Isi |
| --- | --- |
| Awal | Tab level, paket 50 kanji, isi paket, kartu yang keluar (Perlu diulang, Belum pernah, Favorit, Semua, dengan jumlahnya), jumlah 10/20/50, detik per kartu 3/5/10/Bebas, tombol "Mulai N kartu" |
| Tebak | Satu kanji besar. Kartunya terbalik sendiri saat waktunya habis, atau lewat ketukan, tombol, atau Spasi |
| Jawaban | Arti, bacaan kun dan on, satu kata. Tombol Lupa (←) dan Ingat (→) dengan tulisan kapan kartunya muncul lagi |
| Hasil | Berapa yang langsung ingat, rata-rata detik, semua kartunya, "Ulang N kartu", dan "Ambil N kartu berikutnya" |

Di bawah halaman awal ada kanji yang masih sering lupa (lupa dua kali atau lebih, dari jawaban siswa) dan jarak ulangnya. Komponennya di
`components/kanji/flashcard/`, teks tiga bahasa di `flashcard-text.ts`. Pilihan jumlah dan detik diingat di perangkat. Pilihan yang tidak punya kartu
membuat tombolnya mati dengan alasan tertulis.

## Paket 50 kanji

Nama paket dan Paket Materi dari highlight dan favorit: [168](168-paket-materi.md).

Disetujui user 2026-12-27 22:49 WIB, sekaligus permintaan supaya pilihan di bawah kartu tidak monoton. Komponennya `flashcard-box.tsx`.

- Setiap level dibagi per 50 kanji menurut urutan Kanji Library, sama untuk semua siswa. Paket terakhir berisi sisanya, misalnya N5 (79) = 50 dan 29.
  "Semua paket" tetap ada untuk mengulang satu level sekaligus.
- Tandanya: **Belum mulai**, **Sedang dipelajari 25/50**, **Selesai** (cap 済). Angkanya kanji yang pernah dijawab ingat atau benar, juga lewat kuis,
  karena jadwalnya satu. Tanda itu tidak hilang kalau nanti lupa: kanjinya mendapat tanda "Perlu diulang".
- Isi paket terlihat satu per satu: hijau = sudah ingat, sudut oranye = perlu diulang.
- Yang terpilih saat dibuka = paket pertama yang belum selesai. Setelah putaran, halaman hasil memperlihatkan kemajuan paketnya.

## Hubungan dengan jadwal ulang

Tidak ada jadwal kedua: jawabannya masuk `POST /kanji-library/kanji/{char}/review` yang sama dengan kuis dan latihan menulis (SM-2, `services/srs.py`).

- Kartu yang lupa kembali ke belakang sampai diingat. Jawaban pertama dan jawaban ingatnya sama-sama tersimpan. Hasil memakai jawaban pertama.
- Kartu yang belum waktunya diulang (misalnya lewat "Semua") tidak memundurkan jadwal kalau dijawab Ingat, tombolnya bertuliskan "jadwalnya tetap".
  Lupa selalu dicatat. Tanpa aturan ini, menjawab kartu yang sama berkali-kali dalam satu hari membuatnya dianggap dikuasai.
- `srs.next_days` di `/kanji-library/kanji/{char}` dan `/study` = hari sampai muncul lagi bila diingat, dihitung server.
- Jawaban dikirim di belakang layar. Yang gagal terkirim diberitahukan, dan bisa disimpan lagi selama halamannya terbuka.

API baru: `GET /kanji-library/forgotten`, `GET /kanji-library/packs`, serta `exclude`, `shuffle`, dan `pack` di `GET /kanji-library/study`. Tidak ada migrasi.

## Yang dihapus

Flashcard kanji di tab Latihan (`kanji-material-practice.tsx`, `kanji-practice.tsx`). Alamat lamanya (`/kanji/learn?…&drill=flashcard` dan
`/library/kanji?view=flashcard`) dialihkan ke halaman ini. Kuis, Menulis, Soal JLPT, dan Soal JFT di tab Latihan tidak berubah. Vocabulary Flashcard
(kini halaman sendiri, [171](171-vocabulary-flashcard.md)) juga tidak berubah. Halaman ulang gabungan `/cards/study` dihapus kemudian, [189](189-halaman-hafalan-dihapus.md).

Dijaga `e2e/kanji-flashcard.mjs` sampai 360 px dan `backend/tests/test_kanji_library_api.py`.

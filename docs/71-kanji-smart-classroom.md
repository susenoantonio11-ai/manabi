# Modul Kanji di Smart Classroom (user 2026-12-23)

Permintaan user: modul kanji yang masih ada di halaman menu Kanji (`/kanji`) dipindahkan semua ke halaman Smart Classroom Kanji Learning, semua fitur dipertahankan, dan ruang kelasnya dibuat menarik dan tidak membosankan.

## Pembagian halaman
| Halaman | Isi |
| --- | --- |
| `/kanji` | Pintu masuk: kartu Kanji Learning, kartu Kanji Practice, jadwal belajar |
| `/kanji/learn` (dashboard) | Kartu dashboard standar (docs/69), lalu `KanjiModuleCenter`: saringan level, 45 modul, 50 kanji modul terpilih, asal-usul kanji, pencarian + favorit, progres per level, akses cepat (flashcard, kuis, menulis, favorit), tips |
| Ruang Smart Classroom | Papan Kanji Interaktif (`KanjiLiveBoard`), papan materi, coret bebas, latihan modul (kuis, flashcard, menulis) |

Memilih modul membuka 50 kanjinya di tempat yang sama. Mengetuk satu kanji langsung membuka ruang pada kanji itu.

## Papan Kanji Interaktif
Tampil pertama di Smartboard lewat `VirtualLesson.live`, di papan hijau yang sama (`.avr-chalk`).

| Langkah | Isi | Selesai bila |
| --- | --- | --- |
| 見る | Animasi goresan KanjiVG, arti, on, kun, radikal | tombol Lanjut |
| 書く | Menulis goresan demi goresan, titik awal, titik akhir, dan arah dicek | semua goresan benar |
| 字源 | Asal-usul Wiktionary dengan revisi dan lisensi | tombol Lanjut |
| ことば | Kartu kosakata, tebak bacaan lalu balik | semua kartu dibalik |
| 勝負 | Cocokkan 5 kanji pertemuan dengan arti atau bacaan, ada waktu, beruntun, dan jumlah salah | semua pasangan benar |

- Sepuluh kanji pertemuan ada di bawah papan, siswa berpindah kanji tanpa keluar ruang.
- 勝負 menyimpan hasil ke `POST /kanji-library/kanji/{c}/review` (benar pertama kali = Ingat, pernah salah = Lupa), sekali per kanji selama ruang terbuka supaya main ulang tidak menaikkan status.
- "Tandai sudah dikuasai" memakai API status yang sudah ada. Tanda langkah selesai hanya di perangkat (`manabi.kanji.board.<user>`), belum di server.
- Suara hanya saat tombol ditekan, tanpa avatar (docs/64). Pembahasan yang disetujui tetap tampil di "Materi di papan" (docs/66).
- `StrokeOrder` mendapat prop `only`, `board`, dan `onFinish`. Pemutarnya tetap satu.

Tes: `e2e/kanji-classroom.mjs` (1440 dan 390).

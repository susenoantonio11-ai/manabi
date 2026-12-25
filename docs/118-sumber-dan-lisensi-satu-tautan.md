# Sumber dan lisensi: satu tautan di semua halaman

Diminta user 2026-12-25 15:29 WIB, lanjutan dari keterangan suara (docs/116, aturan 87).

## Aturan

Halaman belajar hanya menampilkan tautan "Sumber dan lisensi" (`SourceLink`) atau "Sumber dan lisensi suara" (`VoiceSources`).
Nama pemilik, lisensi, dan perubahannya ditulis di `/sources` (`components/sources/source-list.tsx`).

## Ketentuan yang diperiksa

| Sumber | Lisensi | Kenapa satu tautan cukup |
| --- | --- | --- |
| Wiktionary, Wikinews | CC BY-SA 4.0, CC BY 4.0 | Bagian 3(a)(2) mengizinkan keterangan lewat tautan ke halaman yang memuat informasinya |
| KanjiVG | CC BY-SA 3.0 | Kredit boleh ditulis dengan cara yang wajar menurut medianya |
| JMdict, KANJIDIC2 | EDRDG, CC BY-SA 4.0 | Bila bercampur dengan sumber lain, pengakuan umum di situs sudah cukup, asalkan ada tautan ke berkas dan lisensinya |
| Tatoeba | CC BY 2.0 FR | Penulis kalimat harus bisa disebut, jadi nomor kalimatnya dibawa ke `/sources` dan ditautkan ke halaman kalimatnya |

Tetap tertulis di halaman belajar karena bukan kredit: "Terjemahan AI", "Suara dibuat mesin." (diwajibkan lisensi Supertonic 3),
dan "Level adalah perkiraan.".

## Cara kerja

- `to` memilih baris di `/sources`, misalnya `#kanjivg` atau `#berita-200131` (nomor revisi Wikinews).
- `sentences` dan `kanji` mengisi `?kalimat=` dan `?kanji=`. `/sources` lalu menampilkan tautan ke kalimat Tatoeba atau revisi Wiktionary itu.
- Ekspor CSV Kanji Library tetap membawa keterangan sumber di dalam berkasnya, karena berkas itu keluar dari situs.
- Tes: `e2e/sources.mjs`.

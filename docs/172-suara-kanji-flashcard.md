# 172. Suara di Kanji Flashcard

Diminta user 2026-12-28 00:14 WIB: tambahkan audio untuk kanji, memakai suara dari server, yang diucapkan cukup cara baca Jepangnya.

## Yang terdengar

- Saat kartunya terbalik, bacaan yang tertulis di kartu langsung diucapkan: kun dulu, lalu on, masing-masing paling banyak tiga. Arti, contoh kata,
  dan kanjinya tidak ikut dibacakan. Selagi menebak tidak ada suara, supaya jawabannya tidak bocor.
- Tombol bulat di samping bacaan mengulang suaranya. Tombol "Suara" di atas mematikan suara otomatis, dan pilihannya diingat di perangkat.
- Suaranya berhenti begitu dijawab atau keluar.
- Hanya suara server (VOICEVOX, `services/kanji_voice.py`), tidak pernah suara perangkat. Server suara mati = ditulis di bawah kartu, kartunya tetap
  bisa dimainkan. Sumber suaranya lewat tautan `VoiceSources` di halaman awal.

## Pelafalan

Mesin suara membaca huruf tertentu sebagai partikel: 母 はは menjadi "wawa", 壁 ヘキ menjadi "eki". `_spelled` mengganti tulisan yang dikirim ke
mesin, tulisan di kartu tidak berubah. Semua 2.387 kanji di Kanji Library dicocokkan dengan hasil `/audio_query` VOICEVOX 0.26.2 (versi yang sama
dengan server): sebelum diperbaiki 26 bacaan salah, sesudahnya 0. Yang dicocokkan bunyinya, bukan nada tinggi rendahnya. Versi mesin diganti = cocokkan lagi.

## Beban server

- `GET /kanji-library/kanji/{char}/voice` membuat MP3 sekali per kanji, lalu menyimpannya untuk semua siswa (`speech.render`).
- Koneksi database dilepas sebelum suara dibuat, dan yang belum tersimpan dibuat paling banyak enam sekaligus. Sisanya mendapat 503 lalu dicoba lagi oleh
  browser. Tanpa batas ini, enam siswa yang membalik kartu dengan cepat menahan halaman lain (ditemukan saat uji).
- Browser hanya menyiapkan kartu ini dan kartu berikutnya, unduhan kartu yang sudah lewat dibatalkan (`SenseiVoice.prepareClips`).

Dijaga `e2e/kanji-flashcard.mjs` sampai 360 px (`REAL_TTS=1` memakai mesin suara lokal) dan `backend/tests/test_kanji_voice.py`.

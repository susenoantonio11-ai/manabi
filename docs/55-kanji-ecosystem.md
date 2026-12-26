# 55. Ekosistem Kanji 漢字 (modul 50 kanji + Asal-usul Kanji)

> Sejak 2026-12-23 isi belajar di hub (modul, asal-usul, pencarian, favorit, progres, akses cepat, tips) pindah ke
> dashboard Smart Classroom Kanji Learning. Lihat docs/71.

Permintaan user (2026-12-21, kit `docs/design/kanji-ecosystem`, aslinya
`~/Downloads/PROJECT MANABI/Studio Class/MANABI_Kanji_Ecosystem`):

1. Kanji dikelompokkan ke **modul berisi 50 kanji**, disusun dari mudah ke sulit.
2. Kanji Learning punya fitur yang tidak ada di situs lain: **asal-usul kanji** (contoh 森 = tiga 木), dari sumber
   pendidikan yang kredibel dan tidak melanggar hak cipta.
3. Semua fitur Kanji yang sudah ada tetap dipertahankan. Nama menu sidebar tidak diubah (item tetap "Kanji").

## Rute

| Rute | Isi |
|---|---|
| `/kanji` | Hub: banner (SceneBanner, judul hanya di banner), kartu Kanji Learning + Kanji Practice (gambar dari aset kit, srcset 1x/2x, tidak diperbesar), Program Terarah & Terjadwal (ke `/planner`), pilihan level, kartu fitur Asal-usul Kanji (data nyata 森), daftar 45 modul dengan progres, progres per level, akses cepat ke Kanji Library (flashcard, menulis, bookmark), tips. |
| `/kanji/learn?module=N&char=X&tab=` | ClassShell. Roadmap = satu entri per MODUL (sumber materi, CLAUDE.md 23), hanya modul aktif terbuka, di dalamnya 5 pertemuan x 10 kanji. Tab Class: kanji besar + arti + bacaan, urutan goresan KanjiVG (StrokeOrder lama), Informasi Kanji, Contoh Kosakata (furigana di atas kata), **Asal-usul Kanji**, Contoh Kalimat Tatoeba (furigana SudachiPy), status belajar + bookmark (API lama), toolbar Hiragana/Terjemahan/Audio Reader. Tab Slide = SlideReader. Tab Latihan = kuis arti/bacaan 50 kanji modul (komponen kuis Kanji Library, `module=N`). `?char=森` membuka modul yang memuat kanji itu, `?level=3` membuka modul pertama N3. |
| `/kanji/practice?level=N|jft` | Kanji Practice: mesin sesi Learning Materials yang sama dengan Grammar/Dokkai (kategori `kanji`, soal Question Bank nyata, Latihan per 10 soal, roadmap per sumber). Komponen `GrammarPracticeClass` sekarang menerima konfigurasi (`PracticeClassConfig`) sehingga Grammar dan Kanji memakai satu mesin. Tanpa materi = status kosong yang jujur + tautan ke latihan modul. |
| `/library/kanji` | Halaman daftar lama DIHAPUS (user 2026-12-22, docs/67), dialihkan ke `/kanji`. Detail `/library/kanji/[char]` tetap ada. |

Sidebar: label "Kanji" tidak diubah, tautannya sekarang ke hub `/kanji` (Kanji Library tetap menyala sebagai Kanji).

## Urutan modul (mudah -> sulit), data asli

`GET /kanji-library/modules` mengurutkan 2.211 kanji berlevel: level JLPT perkiraan N5 -> N1 (daftar Jonathan
Waller, CC BY), lalu `position` Kanji Library (peringkat frekuensi koran KANJIDIC2, lalu jumlah goresan). Potongan
per 50 = 45 modul (modul 45 berisi 11 kanji). Modul di perbatasan level ditandai dua level (mis. "N5 · N4").
`GET /kanji-library/modules/{n}` memberi isi modul + status belajar learner. Kanji di luar daftar Waller (176)
tidak masuk modul, tetap ada di Kanji Library.

## Asal-usul Kanji (字源)

- Sumber: bagian **"Glyph origin"** English Wiktionary, lisensi **CC BY-SA 4.0** (sama dengan dataset Kanji
  Library yang sudah CC BY-SA). Teks dikutip apa adanya, disimpan bersama **nomor revisi** halaman, dan UI selalu
  menampilkan sumber + tautan ke revisi itu + lisensi + daftar perubahan.
- Prioritas bagian: Japanese (kokuji/shinjitai) -> Chinese -> Translingual. Bila halaman merujuk ke bentuk lama
  (学 -> 學, 気 -> 氣), asal-usul bentuk lama ikut ditampilkan sebagai "Bentuk asal".
- Kanji tanpa data = status kosong yang jujur ("MANABI tidak mengarang asal-usul kanji").
- Terjemahan: learner memilih bahasa (11 bahasa, sama dengan alat Slide, disimpan di `manabi.slide.reader`).
  POST `/kanji-library/kanji/{char}/origin/translate?lang=` memakai AI pusat (`get_provider`, purpose
  `kanji_origin` di `_PURPOSE_GROUP`), disimpan permanen (docs/135), berlabel "Terjemahan AI, perlu dicek". Teks asli tetap
  di atasnya. AI mati = pesan jujur.
- Data: `backend/app/data/kanji_origin.json`, dibangun dengan
  `scripts/data_build/fetch_kanji_origin.py` (HTML `?action=render` per kanji, jeda antar permintaan, User-Agent
  deskriptif) lalu `scripts/data_build/build_kanji_origin.py`. Sumber yang dipertimbangkan dan tidak dipakai:
  Kanji alive mnemonic (bukan CC), WaniKani (berhak cipta), situs etimologi komersial.

## Aset gambar

Kartu hub memakai potongan dari aset user `01_Kanji_Visual_Assets_Landscape_Study_Culture.png` (buku 漢字 KANJI dan
kaligrafi 書) pada ukuran asli (`public/kanji/*.webp`) + setengahnya (`*-1x.webp`), ditampilkan maksimal setengah
lebar aslinya. Potongan bersakura dan buku catatan bertulisan "日本京" (teks tidak bermakna, README kit meminta teks
dicek manual) tidak dipakai. Teks UI dirender aplikasi, tidak dibakar di gambar.

## Yang disatukan dengan aturan tetap (bukan mockup)

- Tab standar 4 (tanpa tab Pembahasan terpisah), tanpa toolbar anotasi, Chat マナビ先生 hanya saat ikon Chat diklik.
- Tambah Materi = halaman universal `/course/add-material` (hanya admin, role yang ada: learner/admin; role Guru/Official
  belum ada di backend, tidak dibuat role baru).
- "Video" cara penulisan = pemutar urutan goresan KanjiVG yang sudah ada (bukan video mp4 baru).

## QA

- Backend: `tests/test_kanji_library_api.py` (urutan modul N5 -> N1, isi modul, kuis per modul, asal-usul teks asli
  atau kosong, terjemahan mock AI, validasi file data).
- E2E: `e2e/kanji-ecosystem.mjs`.

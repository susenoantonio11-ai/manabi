# Sumber data referensi kanji (`kanji_ref.json`)

- Bacaan, arti bahasa Inggris, jumlah goresan, kelas, peringkat frekuensi, dan nomor radikal: **KANJIDIC2**.
  Contoh kata umum dan artinya: **JMdict**. Keduanya milik Electronic Dictionary Research and Development Group (EDRDG),
  dipakai di bawah lisensi Creative Commons Attribution-ShareAlike 4.0
  (https://www.edrdg.org/edrdg/licence.html). File ini adalah turunan, jadi berlisensi CC BY-SA 4.0 juga.
  Diambil dari paket `jamdict-data` 1.5 (PyPI) dan `kanji-data` (github.com/davidluzgouveia/kanji-data, MIT).
- Level JLPT (N1-N5): daftar Jonathan Waller (tanos.co.uk) lewat `kanji-data`. JLPT tidak menerbitkan daftar kanji resmi
  sejak 2010, jadi level ini perkiraan.
- Nama radikal bahasa Inggris dari nama karakter Unicode "KANGXI RADICAL ...".
- Field WaniKani di `kanji-data` sengaja tidak dipakai.

Kolom: s=goresan, g=kelas (1-6 SD, 8 jouyou SMP, 9-10 jinmeiyou), f=peringkat frekuensi koran (1-2500),
j=level JLPT perkiraan, on/kun=bacaan, en=arti Inggris, r=nomor radikal klasik, rc=karakter radikal,
rn=nama radikal (Inggris), w=[kata, bacaan, arti Inggris] kata umum dari JMdict.

# Sumber data kamus kosakata (`vocab_ref.json`)

- Entri, bacaan, kelas kata, dan arti bahasa Inggris: **JMdict** (EDRDG, CC BY-SA 4.0), dari paket `jamdict-data` 1.5.
  Hanya entri bertanda umum (priority) ditambah kata yang ada di daftar JLPT di bawah. File ini turunan, jadi CC BY-SA 4.0.
- Level JLPT kosakata (N1-N5): CSV `src/n1..n5.csv` dari github.com/jamsinclair/open-anki-jlpt-decks (MIT), yang berbasis
  daftar Jonathan Waller (tanos.co.uk). Dicocokkan per pasangan (tulisan, bacaan) supaya homograf tidak tertukar. Perkiraan, bukan resmi.
- Skrip pembuat: `backend/scripts/data_build/build_vocab_ref.py`.

Kolom entri: k=bentuk kanji, r=bacaan, p=kelas kata ringkas, g=arti Inggris per makna, c=1 bila umum, j=level JLPT perkiraan.

# Sumber data database kosakata JLPT (`jlpt_vocab.json`, Vocabulary Library)

- Daftar kata dan level JLPT N5-N1: CSV `src/n1..n5.csv` dari github.com/jamsinclair/open-anki-jlpt-decks (MIT), berbasis
  daftar Jonathan Waller (tanos.co.uk). Kata yang muncul di dua level memakai level termudah. Perkiraan, bukan daftar resmi.
- Arti Inggris, kelas kata, dan pita frekuensi (tag JMdict nfXX/news/ichi, untuk urutan dalam set): **JMdict** (EDRDG,
  CC BY-SA 4.0) dari paket PyPI `jamdict-data` 1.5. File ini turunan, jadi CC BY-SA 4.0.
- Contoh kalimat + terjemahan Inggris: **Tanaka Corpus / Tatoeba** (CC BY 2.0 FR), dari crate `tanaka` 0.1.0 (crates.io) yang
  mendistribusikan ulang `examples.utf` tanpa perubahan. Dipilih kalimat bertanda "~" (contoh yang sudah dicek) bila ada.
  Kolom `x.id` = nomor kalimat Tatoeba (Jepang_Inggris).
- Bacaan hiragana contoh kalimat: SudachiPy (analisis otomatis, bisa keliru, mis. 私 dibaca わたくし).
- Arti dan terjemahan Indonesia TIDAK ada di file ini. Diisi AI saat user menekan "Lengkapi arti Indonesia" (berlabel).
- Skrip pembuat: `backend/scripts/data_build/build_jlpt_vocab.py`.
- 2026-12-25: arti 38 kata kana yang tertukar dengan kata lain berbunyi sama dibetulkan memakai arti di daftar JLPT di atas (docs/114).

Kolom entri: t=kata, r=bacaan, l=level (1=N1), g=arti Inggris per makna, p=kelas kata, f=pita frekuensi (kecil = sering),
s=nomor entri JMdict, x=contoh {ja, en, id, r=bacaan}.

# Sumber data Kanji Library per level JLPT (`kanji_library.json`)

- Dataset turunan berlisensi CC BY-SA 4.0. Sumber, versi, lisensi, dan sha256 lengkap: `data/kanji-library/PROVENANCE.md`.
- Karakter, arti Inggris, bacaan, goresan, radikal, kelas, frekuensi: KANJIDIC2 2026-341. Contoh kata: JMdict 2026-12-07.
  Contoh kalimat: Tatoeba lewat JMdict. Urutan goresan: KanjiVG r20260714.
- Level JLPT N5-N1: daftar Jonathan Waller lewat kanji-data commit 7ada8dd, dicek identik dengan Jisho.org (13 Des 2026).
  Perkiraan komunitas, bukan daftar resmi. Kanji jouyou atau ber-level JLPT lama di luar daftar Waller disimpan tanpa level.
- Arti Indonesia tidak ada di file ini. Skrip pembuat: `backend/scripts/data_build/build_kanji_library.py`.

## kanji_origin.json

- Asal-usul kanji (bagian "Glyph origin"): **English Wiktionary** (https://en.wiktionary.org), lisensi **CC BY-SA 4.0**
  (https://creativecommons.org/licenses/by-sa/4.0/). Teks dikutip tanpa perubahan isi, per kanji disimpan nomor revisi
  halaman sehingga versi yang dikutip bisa dibuka (`https://en.wiktionary.org/w/index.php?title=<kanji>&oldid=<rev>`).
- Perubahan: HTML diubah menjadi teks biasa, catatan kaki dipindah ke daftar referensi, kanji tanpa bagian asal-usul tidak
  dimasukkan. Dibangun dengan `scripts/data_build/fetch_kanji_origin.py` lalu `scripts/data_build/build_kanji_origin.py`.
- Terjemahan di aplikasi dibuat AI saat diminta dan diberi label AI, tidak disimpan di file ini.

# Daftar pola kalimat JLPT N5-N1 (`grammar_catalog.txt`)

- Isinya hanya NAMA pola dan suara level tiap sumber. Arti, penjelasan, dan contoh kalimat dari sumber mana pun tidak disalin.
- JLPT tidak menerbitkan daftar tata bahasa per level sejak revisi 2010, jadi SEMUA level di sini perkiraan, bukan resmi.
  Rujukan: Hori dkk., makalah database はごろも, NINJAL 2016 (https://doi.org/10.15084/00001473).
- Sumber (dibaca 23 Desember 2026):
  - `o` 出題基準 lama (Japan Foundation dan JEES, sebelum 2010), 機能語 1級 dan 2級, salinan di
    https://www7a.biglobe.ne.jp/nifongo/data/l1_kino.html dan https://www7a.biglobe.ne.jp/nifongo/data/l2_kino.html
  - `w` Jonathan Waller, tanos.co.uk, GrammarList N1-N5 (CC BY, https://www.tanos.co.uk/jlpt/sharing/)
  - `n` 日本語NET, https://nihongokyoshi-net.com/jlpt-grammars/
  - `d` 日本語教師のN1et, https://jn1et.com/jlpt/ (levelnya mengikuti どんなときどう使う日本語表現文型辞典)
  - `j` J-nihongo, https://j-nihongo.com/grammar/n5/ sampai /n1/
- Aturan: pola masuk bila ada di minimal dua sumber, atau di 出題基準 lama. Level = suara terbanyak dari sumber setelah 2010.
  Bila seri: 1級 lama berarti N1, lalu 日本語NET, lalu level yang lebih mudah. Kode: `services/grammar_catalog.py`.
- Sumber yang sengaja tidak dipakai: JLPT Sensei (syaratnya melarang penyalinan) dan はごろも (meminta tidak dipakai ulang).

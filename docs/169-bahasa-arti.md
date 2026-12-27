# 169. Bahasa arti kanji dan kotoba dipilih siswa

Diminta user 2026-12-27 23:33 WIB: arti kanji dan kotoba selama ini hanya bahasa Inggris, dan siswa harus bisa memilih bahasanya.

**Penyebabnya:** arti dari KANJIDIC2 dan JMdict berbahasa Inggris. Arti Indonesia hanya ada di sebagian data dan hanya tampil kalau bahasa situsnya
Indonesia, padahal bahasa awal situs adalah Inggris. Bahasa lain belum pernah disimpan.

## Cara kerjanya

- Pemilih "Bahasa arti" (`MeaningLang`) ada di papan interaktif, tab Latihan, dan pencarian di tab Materi kelas Kanji dan Vocabulary, serta di
  halaman awal Kanji Flashcard. Pilihannya 12 bahasa di `TRANSLATE_LANGS`, terpisah dari bahasa situs, dan diingat di perangkat
  (`manabi.meaning.lang`). Belum memilih = Indonesia kalau situsnya Indonesia, selain itu Inggris.
- Vocabulary Flashcard (tab Latihan) ikut seluruhnya, juga "Kartu lain di luar materi ini" dan paket "Dari materi" (user 2026-12-28 00:00 WIB). Kartu
  yang sudah dimulai ikut berganti saat bahasanya diganti (`LiveMean`).
- Ikut berganti: arti di papan, roadmap, contoh kata, terjemahan contoh kalimat, permainan mencocokkan, kuis arti, dan flashcard.
- Arti yang sudah tersimpan dibaca dulu (`POST /study/meanings`, boleh untuk tamu). Yang belum ada diterjemahkan AI (`POST /study/meanings/make`, hanya
  siswa, paling banyak 40 isi per permintaan), lalu disimpan untuk semua siswa di `kanji_meanings`, `dictionary_glosses`, dan `ai_text_results`.
- Arti dari AI selalu bertanda "AI, perlu dicek". Arti yang sudah ada tidak pernah ditimpa, dan arti bahasa lain bawaan JMdict tidak dipakai (aturan 92).
- Belum tersedia, AI mati, atau jatah AI habis = arti Inggris tetap tampil dengan keterangan, lalu dicoba lagi paling cepat satu menit kemudian.
- Kuis dan permainan selalu satu bahasa. Kalau satu artinya belum ada, seluruh pilihannya memakai Inggris, supaya jawabannya tidak tertebak dari bahasanya.

Yang belum ikut: halaman detail `/library/kanji/[char]`, tabel My Vocabulary, dan aplikasi Android.

Kode: `backend/app/services/meanings.py`, `frontend/src/lib/meanings.ts`, `frontend/src/components/kanji/meaning-lang.tsx`. Migrasi `b5d7f9a1c3e6` hanya
melonggarkan daftar bahasa di `kanji_meanings`.

Dijaga `backend/tests/test_meanings.py` dan `e2e/meaning-language.mjs` sampai 360 px.

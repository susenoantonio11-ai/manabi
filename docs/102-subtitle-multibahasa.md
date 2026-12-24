# 102. Subtitle multibahasa video Sensei

Permintaan user 2026-12-24 20:07 WIB: subtitle di bawah papan video bisa diganti ke bahasa lain walau Sensei menjelaskan dalam bahasa Indonesia, dan harus tampil di ponsel juga.

## Cara memakai
Smart Classroom > Pembahasan > pilihan **Subtitle** di bawah papan: Tidak ditampilkan, Sesuai ucapan Sensei, atau salah satu dari 12 bahasa (Indonesia, Inggris, やさしい日本語, Mandarin, Korea, Vietnam, Thai, Filipino, Myanmar, Khmer, Nepal, Spanyol). Pilihannya diingat di perangkat itu. Khmer juga ditambahkan ke pilihan terjemahan tab Slide, Choukai, dan asal-usul kanji karena daftarnya satu (`lib/translate-langs.ts`).

- Suara, ucapan, dan papan tidak berubah.
- Kalimat contoh berbahasa Jepang tetap tampil dengan furigana di atas artinya.
- Ponsel tegak dan miring: subtitle menempel di bawah layar selama papan ditonton.
- Subtitle awalnya tetap mati di video Sensei (docs/79).

## Cara kerja
`POST /study/explainers/videos/{id}/subtitles` (video) dan `POST /study/explainers/{id}/subtitles` (papan bersuara), isi `{lang}`. AI menerjemahkan saat bahasa itu pertama kali dipilih, paling banyak 30 kalimat per permintaan (Myanmar dan Khmer 8, karena hurufnya memakan lebih banyak token, dan jawaban yang terpotong diminta lagi separuhnya), lalu hasilnya disimpan di `explainer_subtitles` untuk semua siswa. Bila banyak siswa memilih bahasa yang sama bersamaan, hanya satu yang memanggil AI. Kalimat yang diubah admin diterjemahkan lagi sendiri. Papan bersuara dalam bahasa Indonesia, Jepang, dan Inggris memakai teks naskahnya, tanpa AI.

Perintah AI berubah = naikkan `SUBTITLE_PROMPT_VERSION`, terjemahan lama dibuat ulang saat diminta.

## Batas
- Terjemahan AI tidak ditinjau guru, jadi halaman selalu menulis "Subtitle diterjemahkan AI".
- AI tidak aktif = ucapan asli tetap tampil dengan pemberitahuan.
- Diuji di Chromium. Safari iPhone belum diuji.

Uji: `backend/tests/test_subtitles.py`, `e2e/subtitles.mjs`.

## Mode gelap

Ruang Smart Classroom selalu berlatar terang. Di perangkat bermode gelap, warna tulisan ClassShell ikut terbawa sehingga label "Subtitle" dan keterangan AI menjadi putih di atas putih. Aturan `.dark .avr` di globals.css mengembalikan warna terang untuk seluruh isi ruang.

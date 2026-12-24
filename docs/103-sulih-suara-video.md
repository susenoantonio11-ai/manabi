# 103. Sulih suara video Sensei

Permintaan user 2026-12-24 20:32 dan 20:39 WIB: siswa Vietnam bisa menonton video Sensei dengan penjelasan berbahasa Vietnam, seperti sulih suara YouTube, tanpa membayar lagi. Jadi HeyGen tidak dipakai. Videonya tetap satu, hanya suaranya yang diganti.

## Cara memakai
Smart Classroom > Pembahasan > pilihan **Suara** di bawah papan: Suara asli Sensei, atau Vietnam, Inggris, Jepang mudah, Korea, Spanyol, dan Indonesia (bila videonya bukan berbahasa Indonesia). Pilihannya diingat di perangkat itu dan terpisah dari Subtitle.

- Bahasa yang pertama kali dipilih dibuatkan dulu, kira-kira selama videonya sendiri. Suara asli tetap bisa diputar sambil menunggu, lalu berganti sendiri. Siswa berikutnya langsung mendengar hasilnya.
- Kalimat contoh yang seluruhnya bahasa Jepang tetap suara Sensei sendiri, diambil dari videonya.
- Kata Jepang di tengah kalimat dibacakan VOICEVOX, penjelasannya Supertonic 3.

## Cara kerja
`POST /study/explainers/videos/{id}/dub`, isi `{lang, retry}`. Terjemahan subtitle (docs/102) dibacakan mesin suara lalu disusun menjadi satu MP3 sepanjang video (`services/dubbing.py`) dan disimpan di object storage `tts/dub1/`. Pemutar membisukan video dan menjalankan berkas itu bersamanya (`lib/use-dub.ts`, `follow` di `explainer-video-player.tsx`). Status pembuatan ada di `explainer_subtitles.dub`, karena backend berjalan dengan dua proses.

- Alamat berkas dihitung dari terjemahan, ucapan, dan waktunya. Salah satunya berubah = suaranya dibuat ulang saat diminta.
- Kalimat yang terpotong di beberapa baris dibacakan sebagai satu kalimat.
- Tempo dinaikkan hanya bila terjemahannya tidak muat, dan sama untuk seluruh video. Batasnya `FASTEST`. Tempo dasar Vietnam dinaikkan (`speech.PACE`) karena bawaan mesinnya terlalu lambat.
- Pembuatan yang berhenti karena server diganti dikerjakan ulang sesudah 2 menit.
- Cara menyusun berubah = naikkan `VERSION`.

Menambah bahasa: pasang mesin suaranya di `speech.py`, lalu tambahkan kodenya di `LANGS` (`dubbing.py`) dan `DUB_LANGS` (`use-dub.ts`).

## Batas
- Mandarin, Thai, Filipino, Myanmar, Khmer, dan Nepal belum punya suara karena mesin yang terpasang tidak mendukungnya. Halaman menampilkannya sebagai belum tersedia.
- Gerak mulut mengikuti ucapan aslinya, dan suaranya bukan suara klon user. Halaman menuliskannya.
- Tulisan di papan tetap dalam bahasa aslinya.
- Terjemahan AI tidak ditinjau guru.
- Papan bersuara (tanpa video) belum memakai sulih suara ini.
- Diuji di Chromium. Safari iPhone belum diuji.

Uji: `backend/tests/test_dubbing.py`, `e2e/dubbing.mjs`.

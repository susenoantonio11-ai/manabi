# Dua suara tetap MANABI dan kecepatan per level (diminta user 2026-12-28 18:40 WIB)

Permintaan user: dua suara yang dipilihnya di simulasi JFT menjadi suara tetap MANABI, disimpan di server, juga menggantikan suara browser (TTS perangkat) di Smart Classroom dan audio kurikulum bunpou. Kecepatannya ditentukan menurut tingkat kesulitan JLPT, misalnya N1 berbeda dengan choukai N4.

Dipertegas user 19:50 WIB: "untuk buku yang sudah di buat pakai audio lama biarkan saja. audio ini berlaku untuk suara berikutnya dikurikulum. tapi untuk suara reader di classroom dan dalam ekosistem manabi harus dikerjakan. termasuk kalau tidak salah suara di server sudah ada yang laki laki, itu tetap dipertahankan", lalu 19:51 WIB: "yang di ubah hanya suara tts yang masih ada di manabi". Jadi yang diganti hanya suara browser.

## Suaranya

| | Suara | Ketentuan |
|---|---|---|
| Laki-laki (sudah ada di server, dipertahankan) | VOICEVOX:玄野武宏 | https://www.virvoxproject.com/voicevoxの利用規約 |
| Perempuan | VOICEVOX:四国めたん | https://zunko.jp/con_ongen_kiyaku.html |

Keduanya boleh komersial dengan kredit. Buku kurikulum BERIKUTNYA memakai laki-laki VOICEVOX:剣崎雌雄 dan perempuan VOICEVOX:四国めたん untuk semua tokoh (dipilih user di kartu keputusan 19:38 WIB), dengan kecepatan levelnya. Pembuatnya bisa memakai `/mnt/project-files/suara-tetap/mesin`. Kreditnya hanya di `/sources#suara` (aturan 87). VOICEVOX hanya berbahasa Jepang, jadi penjelasan Indonesia, Inggris, dan bahasa lain tetap Supertonic 3. Suara klon HeyGen (aturan 55 dan 60) tidak berubah.

## Kecepatannya

SATU tabel, `PACE` di `backend/app/services/tts.py`, dalam mora per detik tanpa jeda:

| N5 | N4 | N3 | N2 | N1 | JFT | tanpa level |
|---|---|---|---|---|---|---|
| 6,5 | 7,2 | 7,9 | 8,7 | 9,1 | 8,1 | 7,9 |

- Jarak antar level mengikuti hasil ukur audio 公式問題集 oleh peneliti (JSiSE 2023, D4-3, https://www.jsise.org/taikai/2023/program/contents/pdf/D4-3.pdf): N5 5,05, N4 5,59, N3 6,15, N2 6,76, N1 7,07 mora per detik termasuk jeda. Titik acuannya N4 = 7,2, hasil ukur audio contoh A2 milik user.
- JFT 8,1 dipilih user dengan mendengarkan (2026-12-28 18:24 sampai 18:28 WIB).
- Kecepatan bawaan kedua suara berbeda (9,45 dan 8,09), jadi `speed_scale()` menyamakannya. Pilihan kecepatan siswa dikalikan di atas kecepatan levelnya.

## Cara kerjanya

- Kalimat Jepang di kelas: `POST /study/tts` dengan `level`, dibuat sekali, disimpan sebagai MP3 di object storage (`tts/v3/kalimat/`), lalu dipakai semua siswa (`speech.sentence`). Jawaban chat memakai `keep: false` dan tidak disimpan.
- Halaman: `speakJa` dan `readJa` (`frontend/src/lib/ja-voice.ts`). Levelnya dipasang sekali per halaman lewat `useVoicePace()`. Suara perangkat hanya cadangan untuk tamu (docs/166) dan saat server suara mati, dan halaman menuliskannya.
- Versi: `SENTENCE_VERSION` untuk kalimat di kelas. `VERSION` untuk Pembahasan dan suara klon JANGAN dinaikkan, karena ucapan klon akan dibayar lagi dan audio Pembahasan yang sudah bagus dipertahankan.
- Suara Pembahasan dan sulih suara video tidak berubah (`PACE["narasi"]`, sama dengan sebelumnya).

## Yang sengaja tidak diubah

Klip Daily Conversation Class (`public/choukai`), Introduce to Japanese (`public/intro/suara.m4a`), audio Pembahasan, dan buku kurikulum yang sudah jadi. Semuanya rekaman suara server, bukan suara browser.

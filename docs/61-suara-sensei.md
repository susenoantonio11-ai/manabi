# 61. Suara マナビ先生

Keputusan user 2026-12-22: suara tidak boleh berhenti di tengah video, video sampai 10 menit, suara Indonesia dan Inggris harus jelas, pelafalan lebih alami.

## Penyebab suara berhenti (diukur di log produksi)

Token login berlaku 15 menit. Pemutar mengambil audio dengan `fetch` biasa yang tidak memperbarui token, sehingga `/study/tts` menjawab 401 (25 kali dalam 3 jam) dan ucapan berikutnya hilang. Saat deploy ada 5 jawaban 500 tanpa percobaan ulang. Mesin VOICEVOX sendiri sehat.

## Cara kerja

1. `services/speech.py` memecah ucapan adegan. Bagian Jepang ke VOICEVOX, bagian Indonesia/Inggris ke Supertonic 3 (pria M1, wanita F1).
2. Potongan dirapikan heningnya, disamakan kerasnya, disambung dengan jeda (titik 0,38 detik, koma 0,2 detik), lalu menjadi satu MP3 44,1 kHz.
3. MP3 disimpan di object storage `tts/v1/<hash>.mp3`. Alamatnya hash isi, jadi naskah yang diedit otomatis mendapat audio baru. Naikkan `VERSION` bila cara membuat suara berubah.
4. Audio disiapkan di latar belakang setelah naskah ditulis, diedit, atau disetujui. Bila belum siap, dibuat saat diputar.
5. `GET /study/explainers/{id}/audio/{scene}?lang=&voice=`: siswa hanya untuk naskah yang tayang, admin untuk semua.

Pemutar (`lib/sensei-voice.ts`): login diperbarui saat 401, percobaan ulang sampai 5 kali, dua adegan berikutnya diunduh lebih awal, jeda melanjutkan dari detik yang sama, kecepatan tanpa sintesis ulang, dan penjaga yang melanjutkan bila pemutaran macet. Suara perangkat hanya cadangan, dibaca per kalimat pendek karena Chrome memutus ucapan panjang.

Jawaban chat di Kelas Virtual memakai mesin yang sama lewat `POST /study/tts` (`lang` id, en, atau ja), hanya disimpan di memori.

## Pelafalan Jepang

`services/ja_speech.py`: istilah tata bahasa (普通形, て形, 空所, dan lain-lain) didaftarkan ke kamus VOICEVOX, jeda di tanda kutip 「」 dihapus, dan partikel sesudahnya disambung. Tempo 0,96 dan intonasi 1,15. Kata baru yang salah dibaca ditambahkan di `TERMS`.

## Mesin dan lisensi

- VOICEVOX ENGINE 0.26.2, kredit "VOICEVOX:玄野武宏" selalu tampil.
- Supertonic 3 (`supertonic` 1.3.1), kode MIT, model OpenRAIL-M: boleh komersial, wajib memberi tahu bahwa suara dibuat mesin. Uji transkripsi ulang Whisper small: kesalahan kata suara M1 0,0% (Indonesia) dan 1,5% (Inggris). Piper Indonesia tidak dipakai karena datanya nonkomersial.
- Container `manabi-tts-multi-prod` dari `deploy/tts-multi/Dockerfile`, dijaga `ensure_tts_multi` (1,5 GB, 2 CPU, tanpa port publik, `TTS_MULTI=off` mematikan). Backend: `TTS_MULTI_URL`.

Tes: `backend/tests/test_tts.py`, `backend/tests/test_explainers.py`, `e2e/voice.mjs` (memutar satu naskah penuh dengan login yang habis dan 503 buatan).

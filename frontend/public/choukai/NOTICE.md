# Suara Choukai Master Class

Semua berkas .mp3 di folder ini dibuat dengan VOICEVOX ENGINE 0.24.1 (https://voicevox.hiroshiba.jp/, ketentuan: https://voicevox.hiroshiba.jp/term/).

- VOICEVOX:玄野武宏 (ketentuan: https://www.virvoxproject.com/voicevoxの利用規約)
- VOICEVOX:冥鳴ひまり (ketentuan: https://www.meimeihimari.com/terms-of-use)
- VOICEVOX:青山龍星 (ketentuan: https://www.virvoxproject.com/voicevoxの利用規約), hanya di folder `speak/` (アンディさん di latihan bicara 話す, docs/249)

Kreditnya wajib tampil di halaman yang memutar suara ini dan di `/sources`. Naskah percakapan, soal, dan gambar gedung ditulis dan dibuat MANABI, tidak diambil dari ujian atau buku. Teksnya di `src/components/choukai/choukai-master-data.ts`, lama dan gelombang suaranya di `choukai-sound.json`.

Folder `speak/` berisi suara latihan bicara 話す: s* = マナビ先生 (玄野武宏), m* = ミンさん (冥鳴ひまり), a* = アンディさん (青山龍星), f* = kalimat pembetulan (玄野武宏). Teksnya di `src/components/choukai/speak-data.ts`, cara membuatnya di `docs/design/conversation-speak/suara.py`. Subfolder `speak/<kelas>/` (clinic, phone, home, office, radio) berisi kelas bicara percakapan lain dengan tiga suara yang sama, teksnya di `speak-lessons.json`, pembuatnya `docs/design/conversation-speak/kelas.py`.

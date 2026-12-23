# 89. AI assistant for smartboard

Permintaan user 2026-12-23 22:17 WIB: video tetap dianalisis, tetapi tulisan papannya dikerjakan AI langsung, supaya menambah materi lebih cepat. Yang ditulis: judul materi dan artinya, kegunaan dan penerapannya, perubahan kata kerja, contoh, dan semua poin penting. Narasi interaksi tidak ditulis. Fitur lama tidak dihapus.

## Alur

1. Add Material > kartu HeyGen > Unggah video > "AI assistant for smartboard" (pilihan pertama). Cukup video dan nama pola, tanpa berkas materi. Pilihan "Cocokkan dengan berkas materi" (docs/75) tetap ada.
2. AI Worker memproses video dan mengenali ucapan seperti biasa.
3. AI (`board_assistant`, `app/ai/board_assistant.py`) menulis baris papan dan menunjuk kalimat yang membahasnya. Server (`services/board_assistant.py`) memeriksa, memberi detik, lalu menyimpannya.
4. Admin memeriksa, mengubah langsung di papan (docs/88) atau di daftar kalimat, lalu menyetujui. Tidak pernah tayang sendiri.

Video lama juga punya kartu "AI assistant for smartboard" di tinjauannya, dengan permintaan tambahan, tulis ulang, dan kembalikan papan sebelumnya.

## Aturan

- Baris AI = `captions` biasa dengan `note: true`, `role`, `n`, dan `ai` (`said` dibahas di video, `added` ditambahkan AI). Ucapan video tidak pernah diubah, jadi pemeriksaan kecocokan tetap sama. Role baru `meaning` = arti di samping judul papan.
- Contoh kalimat yang tidak terdengar di video tidak pernah ditulis, hanya dilaporkan. Baris lain yang tidak dibahas boleh ditambahkan AI, tetapi selalu ditandai "Ditambahkan AI".
- `<known>` (arti, rumus dari data yang sudah diperiksa) dan berkas materi, bila ada, mengalahkan hasil dengar mesin.
- Video tayang, atau papan yang diedit sementara AI bekerja, hanya mendapat usulan (`board_ai.proposal`). Siswa tidak melihat perubahan sebelum admin menyimpan.
- AI mati atau gagal: papan dari pilihan ucapan (docs/79) tetap dipakai dan alasannya ditulis di kartu.
- Video diproses ulang: papannya ditulis lagi dari ucapan yang baru. Berkas materi yang diunggah sesudahnya menggantikan papan AI.

Uji: `backend/tests/test_board_assistant.py`, `e2e/board-assistant.mjs`.

# 78. Papan video hanya memuat poin dari berkas materi

Permintaan user 2026-12-23 12:02 WIB: "yang terilustrasi hanya poin-poin yang ditulis di papan tulis berdasarkan tulisan file yang di-upload. Kalau Sensei menjelaskan seperti interaksi, tidak perlu dibuat."

- Video yang punya berkas materi memakai SATU papan (`PointsBoard`) untuk seluruh video, susunannya seperti papan tulis guru: nama pola, kegunaan, 作り方, tabel kelompok kata kerja, 例文, ポイント, まとめ.
- Tiap poin muncul saat Sensei membahasnya dan tidak hilang. Sapaan, pertanyaan, ajakan, dan penjelasan lisan tidak ditulis.
- `captions[].role` dan `n` (dari `board_sync.mark`) menandai poin materi. Kosong = hanya diucapkan. Admin bisa mencentang "Tulis di papan" per kalimat.
- Nama pola selalu menjadi judul papan. Teks ucapan di bawah papan (CC) awalnya mati untuk video seperti ini.
- Smartboard memakai papan yang sama, bernama 板書. Papan soal Question Bank tidak berubah.
- Poin materi yang tidak dibahas di video tetap hanya dilaporkan, tidak ditulis.
- Video tanpa berkas materi, atau yang tidak satu pun poinnya cocok, memilih poinnya dari ucapan (docs/79).
- Video lama ditandai ulang saat Add Material dibuka (`board_sync.VERSION`). Tulisan yang sudah diedit atau tayang tidak diubah, hanya dipilih mana yang poin.

Susunan berkas yang disarankan: nama pola, satu kalimat kegunaan, 作り方 dengan tanda ＋, perubahan kata kerja dengan panah (触る→触らない) per kelompok, lalu 例文.

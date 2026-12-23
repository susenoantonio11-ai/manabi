# 79. Papan poin penting untuk semua video

Permintaan user 2026-12-23 12:35 WIB: "saya minta konsep ini diberlakukan tetap untuk semuanya." Konsepnya = docs/78: papan hanya memuat poin penting, tiap poin muncul saat Sensei membahasnya, obrolan cukup terdengar.

- Berlaku untuk semua video avatar dan semua halaman kelas, lama dan baru. Papan yang menulis seluruh ucapan (`VideoBoard`) dihapus.
- Ada berkas materi: poin dari berkas itu (docs/78).
- Tidak ada berkas materi, atau tidak satu pun barisnya terdengar: poin dipilih dari kalimat yang diucapkan (`services/board_points.py`). Aturan tanpa AI bekerja lebih dulu, lalu AI (`board_points`, hanya menunjuk nomor kalimat dan tempatnya) memperbaikinya di latar belakang. Paling banyak 14 kalimat. AI mati = pilihan tanpa AI tetap dipakai.
- Tulisannya selalu ucapan yang ditinjau admin, tidak ada kalimat baru. Salam, penutup, pertanyaan, ajakan, dan terjemahan contoh tidak dipilih.
- `explainer_videos.points`: kosong, `wait`, `done`, `off`, `admin`. Pilihan yang sudah disimpan admin tidak pernah ditimpa.
- Video lama: siswa langsung melihat papan ringkas (dipilih saat dibaca), lalu pilihan AI disimpan saat Add Material dibuka. Teks dan status tayangnya tidak berubah.
- Papan soal Question Bank tidak berubah. Teks ucapan (CC) awalnya mati di semua video.

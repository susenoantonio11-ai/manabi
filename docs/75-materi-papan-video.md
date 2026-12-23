# 75. Berkas materi untuk papan video HeyGen

Permintaan user 2026-12-23 08:02 WIB: di kartu video HeyGen ada tempat mengunggah materi, sistem memproses kedua berkas dan
menyesuaikan ucapan dengan tulisan di papan, semua format berkas, supaya tidak perlu mengedit manual.

## Alur
1. Add Material > Video avatar (HeyGen): pilih video, lalu berkas materi (opsional). Untuk video yang sudah ada: buka videonya, kartu "Berkas materi untuk papan".
2. `services/material_reader.py` membaca berkas menurut isinya, bukan namanya: PDF, pindaian dan foto (OCR di AI Worker), Word, PowerPoint, Excel, ODF, EPUB, RTF, HTML, CSV, subtitle, dan teks. Maksimal 50 MB dan 60 halaman. Yang tidak bisa dibaca (Pages, Keynote, ZIP, audio, berkas terkunci) ditolak dengan alasannya.
3. `services/board_sync.py` mencocokkan tiap baris dengan ucapan berwaktu, tanpa AI.
4. `services/board_material.py` menulis papan, menyimpan laporan di `explainer_videos.board_material`.

## Ucapan dan papan tetap sama
| Status | Arti | Papan |
| --- | --- | --- |
| same, fixed | diucapkan, salah dengar mesin dibetulkan | tulisan materi |
| close | mirip, ada kata yang berbeda | ucapan, admin yang memilih |
| note | dibahas dengan kata lain (label yang disebut, atau ditunjuk AI) | catatan berbingkai pada detik itu |
| missing | tidak terdengar | tidak ditulis, dilaporkan |

- Satu kata isi yang berbeda (窓 dan ドア) tidak pernah menggantikan ucapan. Contoh kalimat Jepang yang tidak diucapkan tidak pernah menjadi catatan otomatis.
- AI (`board_notes`) hanya menunjuk nomor kalimat, tidak menulis. AI mati: barisnya dilaporkan belum cocok.
- Video yang sudah tayang tidak berubah. Papan baru menjadi usulan sampai admin menyimpannya. Video baru tetap wajib disetujui admin.
- Catatan tidak ikut dihitung dalam kecocokan ucapan.

## Uji
`backend/tests/test_board_material.py`, `e2e/explainer-material.mjs`.

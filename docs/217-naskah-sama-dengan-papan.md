# Naskah yang dibacakan sama dengan tulisan smartboard

Diminta user 2026-12-30: naskah video HeyGen dan naskah materi bersuara terlalu berbeda dan lebih singkat dari materi yang ditulis di smartboard, "bisa tidak itu disamakan saja?".

## Penyebab

- Video: naskah ditulis AI yang diminta bercerita dan memilih sedikit materi (paling banyak dua contoh), lalu papannya ditulis langkah AI lain sesudah videonya didengarkan, dengan kalimatnya sendiri. Dua tulisan itu tidak pernah dicocokkan.
- Papan bersuara: mode singkat boleh memakai satu contoh dan butir paling banyak 12 kata, dan tidak ada yang memeriksa apakah tulisan papannya diucapkan.
- Naskah buku: ditulis terpisah dari papan pelajarannya, jadi sebagian baris (tempat, rasa, rumus, コツ) tidak ikut dibacakan.

## Cara sekarang

- Satu daftar baris papan (`backend/app/services/board_script.py`) disusun dari data materi TANPA AI: arti, penjelasan, rumus, tiga contoh, dan コツ yang sudah disetujui.
- AI menulis kalimat penghubung saja dan wajib mengucapkan setiap baris. Server memeriksanya: yang terlewat ditulis ulang sekali, lalu ditambahkan server (`fill`). Obrolan yang tidak ada di papan dibuang lebih dulu bila terlalu panjang (`trim`).
- Batas 1 menit 20 detik (aturan 64) tetap. Materi yang tidak muat dikurangi dari baris yang paling tidak penting, di ucapan DAN di papan (`room`), jadi keduanya tetap sama.
- Papan video yang dibuat di MANABI memakai daftar yang sama, dan hanya baris yang terdengar yang ditulis, di detik saat diucapkan (`lay`). Papan AI untuk video unggahan tidak lagi menulis baris penjelasan atau tips yang tidak diucapkan, hanya arti dan rumus yang boleh dilengkapi dengan tanda (`KEEP`).
- Papan bersuara: contoh yang belum dibahas AI ditambahkan (paling banyak tiga), dan tulisan yang belum diucapkan disebut per bahasa di pemeriksaan naskah.
- Tambah Materi: naskah draf menampilkan "tulisan papan belum diucapkan" beserta barisnya dan tombol "Samakan naskah dengan papan" (`exv-unsaid`, `exv-same`).
- Video dan naskah yang sudah tayang tidak diubah. `FORMAT` papan sengaja tidak dinaikkan.

Dijaga `tests/test_board_script.py` dan `e2e/script-tools.mjs`.

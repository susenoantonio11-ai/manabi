# 98. Papan bisa disusun bebas: geser, warna, simbol, dan sketsa

Permintaan user (2026-12-24 14:27 WIB): "fitur edit papan ... baru bisa mengedit teks saja. selanjutnya saya ingin sempurnakan agar bisa memindahkan, menggeser, mewarnai font, memberi simbol/sketsa."

## Cara pakai (admin, Add Material, "Edit di papan")
- Klik tulisan = mengetik. Seret = memindahkan. Garis bantu biru membantu meluruskan. Tombol panah juga menggeser.
- Judul pola dan nama bagian (作り方, 例文, ポイント, まとめ) bisa digeser dan diwarnai, isinya tidak.
- Warna kapur: 7 warna. Sorot sebagian huruf di kotak tulis untuk mewarnai sebagian saja. Kata berfurigana diwarnai utuh.
- Simbol: panah, panah lengkung, garis, garis bergelombang, lingkaran, kotak, centang, silang, segitiga, bintang, kurung kurawal, balon ucapan. Ukuran diubah dari sudutnya, bisa diputar.
- Gambar tangan: mouse, jari, atau pena. Goresan sewarna menjadi satu sketsa.
- Gambar muncul bersama tulisan terdekatnya. Detiknya bisa diatur sendiri.
- "Urungkan satu langkah", "Kembalikan tempat dan warna semula", dan "Batalkan semua".

## Data
Di `captions` (JSON, tanpa migrasi): `look` = {x, y, size, color, marks} dan `art` = {kind, of, w, h, turn, strokes}. Peran `art` = tulisan bebas, simbol, sketsa, atau pengaturan judul (`kind: label`). Posisi dalam satuan kanvas 780 x 320. Karena tersimpan di captions, semuanya ikut pada versi perbaikan suara dan gestur. Jumlah titik sketsa dibatasi server.

## Tampilan
Begitu ada satu tulisan yang digeser atau satu gambar, papan memakai kanvas tetap yang diperkecil utuh (`board-stage.tsx`). Lingkaran di sebuah kata tetap melingkari kata itu di ponsel, dan kanvasnya tidak pernah masuk ke tempat Sensei. Akibatnya huruf di ponsel mengecil bila tulisan disebar selebar papan komputer. Tempat asal tulisan yang digeser dibiarkan kosong supaya tulisan lain tidak bergeser.

Uji: `e2e/board-write.mjs`, `test_board_look_and_art`.

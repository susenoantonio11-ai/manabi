# 100. Format papan yang sama untuk semua video

Permintaan user 2026-12-24 19:00 WIB: format penulisan papan sama untuk semua video, hanya poin penting, menarik, dan memakai sketsa. Isinya arti pola, kegunaan, kapan digunakan, rumus dan perubahan kata kerja, serta contoh soalnya. 19:11 WIB: "tambahkan juga format rumusnya".

## Susunan (`PointsBoard`)

1. Judul pola, garis kapur, arti, dan satu sketsa di sampingnya.
2. 使い方 (role `text`) dan いつ (role `when`), masing-masing satu baris pendek.
3. 作り方: rumus (role `form`), satu baris per jenis kata, "jenis kata dan bentuknya ＋ bunyi polanya". Tiap bagian di dalam kotak. Warna jenis kata selalu sama. Di bawahnya perubahan kata per kelompok (`group`, `change`).
4. 例文 (role `example`), pola yang dipelajari berwarna kuning.
5. 練習 (role `quiz` dan `key`), lalu ポイント bila perlu.

Bagian yang tidak punya isi tidak ditampilkan. Tiap nama bagian punya gambar kecil yang tetap (`MARK`).

## Isi

- AI (`board-assistant-v2`) menulis isinya, server membatasi jumlah baris (`_CAPS`). Aturan docs/89 tetap: contoh yang tidak terdengar tidak ditulis, tambahan AI ditandai.
- Rumus yang tidak ditulis AI diambil dari data materi, kecuali datanya sendiri ditulis AI (`_formula`).
- Soal: contoh terakhir yang diucapkan, bunyi polanya diganti garis kosong (`_quiz`). Kuncinya muncul setelah kalimat itu selesai diucapkan. Contoh yang hanya satu tetap menjadi contoh.
- Sketsa: 24 gambar di `board-sketches.ts`, namanya dipilih AI, dan ditebak dari isinya bila pilihannya tidak ada di daftar. Disimpan sebagai `art` tanpa tempat, jadi mengikuti susunan sampai admin menggesernya. Gambarnya juga ada di menu Simbol editor papan.

## Video lama

- Susunan, warna, dan gambar kecil langsung berlaku karena ada di tampilan.
- Isinya ditulis ulang satu kali per video saat Add Material dibuka, dua video sekaligus (`outdated`). Yang belum tayang dan belum disentuh langsung diganti. Yang tayang, disimpan admin, atau memakai berkas materi hanya mendapat usulan.
- Papan yang sudah digeser atau diwarnai admin dilewati, dan yang digeser tetap memakai susunan lama (`board_layout` 1).
- AI gagal: papan lama tetap, dicoba lagi setelah satu jam. Dibatalkan admin: tidak ditulis lagi.
- Isi format berubah = naikkan `FORMAT`.

Uji: `backend/tests/test_board_assistant.py`, `e2e/board-format.mjs`, `e2e/board-assistant.mjs`, `e2e/board-write.mjs`.

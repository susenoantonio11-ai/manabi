# Naskah video mengikuti penjelasan materi, paling lama 2 menit

Diminta user 2027-01-01 10:47 WIB, dengan contoh naskah siap dari buku untuk satu pola N3 yang hanya sekitar 45 detik: "narasi script harus mengikuti penjelasan materi yang sudah dibuat lebih dahulu. semua point-point penting harus masuk dalam penjelasan. maksimal penjelasan 2 menit."

## Penyebab

- Naskah siap dari buku ditulis terpisah dari materi polanya dan dibatasi 1 menit 10 detik, jadi hanya memuat sebagian poin. Naskah itu dibuka apa adanya, tanpa dicocokkan dengan penjelasan materinya.
- Naskah AI dibatasi 1 menit 20 detik (docs/94). Papan penuh satu pola sudah sekitar 75 detik, jadi kesalahan umum dan beda dengan pola yang mirip hampir tidak pernah muat.

## Cara sekarang

- Batas semua naskah video menjadi 2 menit termasuk salam dan jeda: `LIMIT = 120` (`services/video_maker.py`) dan `VIDEO_LIMIT = 120` (`lib/explainer-videos.ts`), keduanya harus sama. Pilihan lama di "Tulis naskah dengan AI": 1:00, 1:30, 2:00. Ini menggantikan 1:20 di docs/94 dan docs/217, dan 1:10 untuk naskah buku di docs/144.
- Daftar baris naskah video (`board_script.rows(s, lang, True)`) sekarang juga memuat poin penting lain dari materi: kesalahan umum (paling banyak 2 kalimat) dan beda dengan pola yang mirip (paling banyak 2), dengan peran `note`. Keduanya hanya ada dalam bahasa Indonesia, jadi naskah bahasa lain tidak berubah. Bila tidak muat, poin tambahan ini yang dikurangi lebih dulu, sesudah itu baru baris papan menurut urutan lama (`room`).
- Naskah siap dari buku dilengkapi server tanpa AI (`board_script.complete`, `explainer_video._whole`): kalimat buku tidak diubah, baris materi yang belum diucapkan disisipkan menurut urutan papan, sesudah salam pembuka dan sebelum penutup, selama masih muat 2 menit. Kartu "Naskah siap dari buku" menampilkan naskah yang sudah lengkap, lamanya, dan jumlah kalimat yang ditambahkan (`exv-ready-added`).
- Naskah buku yang sudah pernah dibuka tampil seperti yang tersimpan. Bila masih ada baris yang belum diucapkan, daftar "tulisan papan belum diucapkan" di Tambah Materi menyebutnya (docs/217).
- Papan video dari MANABI menulis poin tambahan yang diucapkan sebagai ポイント (`lay`). Papan bersuara dan papan 形 di kelas tidak berubah.
- Video dan naskah yang sudah tayang tidak diubah.

## Biaya

Biaya HeyGen dihitung per detik. Video 2 menit paling banyak 50% lebih mahal daripada video 1 menit 20 detik. Perkiraan biayanya tetap tampil sebelum saldo terpakai, dan hanya akun official yang menekan Buat suara atau Buat video.

Dijaga `tests/test_board_script.py`, `tests/test_grammar_book.py`, `tests/test_video_maker.py`, dan `e2e/script-tools.mjs`.

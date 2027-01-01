# 240. Naskah video Sensei paling lama 1 menit 10 detik

Diminta user 2027-01-01 15:54 WIB: "script naskah yang untuk video heygen maksimal durasi 1:10 detik, tetapi semua penjelasan inti
yang ada di materi harus tetap masuk script, misalnya arti polanya, 作り方, 使い方, contoh, dan lain-lain". Pukul 15:54 WIB juga:
"opening harus tetap ada". Ini menggantikan batas 2 menit di docs/236.

## Yang berubah

- Batas seluruh video, termasuk salam pembuka, penutup, dan jeda: 70 detik (`video_maker.LIMIT`, `VIDEO_LIMIT`, keduanya harus sama).
  Pilihan lama video di Tambah Materi: 0:50, 1:00, 1:10.
- Salam pembuka dan penutup tetap ada (docs/62). Keduanya memakai sekitar 18,5 detik, jadi isi pelajaran mendapat sekitar 48 detik.
- Urutan yang didahulukan saat waktunya sempit (`board_script.room`): arti, semua baris 作り方, baris pertama 使い方, tiga contoh,
  lalu コツ, baris 使い方 berikutnya, dan paling akhir poin tambahan (kesalahan umum, beda dengan pola yang mirip).
- Kalimat penghubung AI dipersingkat: jatahnya 5 detik (`BRIDGE`), dan instruksi AI meminta satu kalimat pembuka saja.
- Naskah siap dari buku memakai batas dan urutan yang sama. Kalimat bukunya tetap tidak diubah.
- Tidak ada yang dibuang diam-diam. Tulisan materi yang tidak muat disebut di kartu "Naskah siap dari buku" (`left`), dan di editor
  naskah lewat daftar "belum diucapkan" yang sudah ada (docs/217), dengan tombol "Samakan naskah dengan papan".

## Yang tidak berubah

- Video dan naskah yang sudah tayang. Naskah yang sudah disimpan tetap seperti tersimpan, editor hanya memperingatkan bila lebih dari 1:10.
- Papan bersuara dan papan 形.
- Biaya tetap terlihat sebelum saldo terpakai, dan Claude tidak membuat video atas nama user.

## Batas yang diketahui

- Diukur dengan contoh materi: arti, tiga 使い方, tiga 作り方, tiga contoh, dan コツ memakai sekitar 38 detik, jadi muat. Pola yang
  penjelasannya lebih panjang akan kehilangan poin tambahan dulu, lalu baris 使い方 lanjutan, lalu コツ.
- Mutu naskah dengan AI sungguhan belum diuji.

Dijaga `tests/test_board_script.py`, `tests/test_grammar_book.py`, `tests/test_video_maker.py`, dan `e2e/script-tools.mjs`.

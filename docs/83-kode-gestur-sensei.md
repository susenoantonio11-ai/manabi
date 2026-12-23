# 83. Kode gestur dan ekspresi Sensei

Permintaan user (2026-12-23 14:12 WIB): mengenali pola serta membaca gestur dan ekspresi dari video dasar, lalu membuat kode tetap. Alasannya, gestur tangan hasil HeyGen sering kaku sehingga video harus dibuat ulang 2 sampai 3 kali.

## Kode tetap

Sumber tunggal: `backend/app/services/gesture_codes.py`. Sisi papan berarti sisi kiri gambar (tangan kanan Sensei).

| Kode | Gestur | Kode | Ekspresi |
| --- | --- | --- | --- |
| GS | Siap, tangan di bawah | EN | Tenang |
| GW | Menyambut, kedua tangan melebar | ES | Senyum |
| GB | Menjelaskan, kedua tangan terbuka | EG | Gembira, senyum lebar |
| GD | Tangan di dada | EA | Alis terangkat, menekankan atau bertanya |
| GP | Satu tangan ke sisi papan | EF | Serius, alis turun |
| GL | Satu tangan ke sisi luar | | |
| GT | Telunjuk, poin penting | | |
| GO | Tanda oke | | |
| GM | Kepalan semangat | | |
| GJ | Jempol, pujian | | |

## Cara kerja

1. Saat admin membuka daftar video di Add Material, `services/gestures.py` mengirim satu video yang belum dibaca ke AI Worker (prioritas rendah, satu per satu, paling banyak 3 kali coba).
2. `worker/gestures.py` membaca titik tubuh, tangan, dan wajah dengan MediaPipe (Apache-2.0), 10 gambar per detik, tanpa API luar. Video asli dipakai bila ada, bila tidak ada dipakai video hasil.
3. Hasil disimpan di `explainer_videos.gestures`: `status`, `version`, `on` (original atau result), `gestures[]`, `expressions[]`, `bases[]`.
4. `bases` adalah rentang minimal 4 detik berisi gestur netral (GS, GB, GP, GL) yang bagus, dari yang terpanjang. Rentang ini disiapkan sebagai bahan video dasar.

## Bagus, Cukup, Kaku

Angka di bawah adalah perkiraan yang dikalibrasi hanya dari dua video, bukan ukuran resmi.

- Kaku: tangan terangkat tidak bergerak 3 detik atau lebih, atau gerakan meloncat.
- Cukup: diam 1,8 sampai 3 detik, atau pose yang sama lebih dari 9 detik.
- Bagus: selain itu.

## Hasil pada video asli

| Video | Temuan |
| --- | --- |
| ～にほかならない | GD detik 2,2 sampai 6,7 kaku (tangan di dada diam 4,0 detik). Rentang terbaik 47,5 sampai 90,2. |
| ～ないでください | Tidak ada bagian kaku, GD detik 18,2 sampai 21,6 cukup (diam 2,8 detik). Rentang terbaik 2,8 sampai 17,9. |

Satu video 80 sampai 90 detik selesai dalam sekitar satu menit di mesin uji. Kecepatan di VPS bisa berbeda.

## Mengubah

- Gestur baru: tambah kode baru di `gesture_codes.py`, `GESTURE_CODES` di `lib/explainer-videos.ts`, `schemas/explainer_video.py`, dan tiga berkas bahasa. Kode lama jangan dipakai ulang.
- Cara membaca berubah: naikkan `VERSION`, video lama dibaca ulang sendiri.

## Pengujian

- `backend/tests/test_gestures.py`
- `e2e/gesture-codes.mjs` (perlu satu video yang sudah terbaca)

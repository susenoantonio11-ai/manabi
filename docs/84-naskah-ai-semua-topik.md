# 84. Naskah AI untuk semua topik

Permintaan user 2026-12-23 16:16 WIB: "untuk membuat naskah AI tidak bisa dikarenakan topik yang dipilih tidak bisa. selanjutnya perbaiki agar semua topik dapat di generate naskahnya oleh ai."

## Sebab

Daftar pola (docs/80) hanya berisi nama, dan materi baru (docs/81) boleh disimpan hanya dengan judul. Penulis naskah menolak materi yang belum punya arti, teks, atau contoh, jadi pola seperti ～間 tidak bisa dipakai.

## Sekarang

1. Admin memilih topik apa pun lalu menekan tombol naskah, di kartu naskah AI atau di "Buat otomatis".
2. Bila isinya kosong, `services/lesson_fill.py` meminta AI melengkapi materi, lalu naskah ditulis dari materi itu.
3. Bila admin melampirkan berkas materi, isinya diambil dari berkas dan AI tidak melengkapi apa pun.

| Materi | Isi buatan AI disimpan di |
| --- | --- |
| Pola draf dan materi tulisan guru yang masih kosong | Materinya sendiri sebagai draf, bisa dibetulkan lewat Ubah materi, belum terlihat siswa |
| Kanji, kosakata, pola yang sudah tampil, atau yang sebagian sudah ditulis guru | Hanya naskah itu, data aslinya tidak berubah |
| Soal, bacaan, dan dialog Question Bank | Tidak pernah dilengkapi |

Soal tanpa kunci jawaban tetap ditolak, karena kunci hanya boleh dari Question Bank.

## Tanda belum ada sumber

`source.ai_written` menandai isi yang seluruhnya ditulis AI. Peringatannya tampil di kartu materi, di tinjauan naskah, dan di naskah video (`maker.unsourced`). Menyetujui naskah atau video dari pola draf sekaligus menampilkan polanya ke siswa.

## Pengujian

- `backend/tests/test_lesson_fill.py`
- `e2e/all-topics.mjs` (1440 dan 390)

# 168. Nama paket flashcard dan Paket Materi

Diminta user 2026-12-27 23:19 WIB, dan dua hal di bawah ini dibenarkan user 23:21 WIB: isinya milik setiap siswa, dan kotoba memakai awalan KT.

| Nama | Isi |
| --- | --- |
| `KJ-N1-01`, `KJ-N1-02`, ... | Daftar kanji per level, 50 per paket, sama untuk semua siswa |
| `KJ-N1-Materi.01`, `.02`, ... | Kanji yang di-highlight dari materi atau ditandai favorit oleh siswa itu |
| `KT-N1-Materi.01`, `.02`, ... | Kotoba yang di-highlight atau ditandai favorit |
| `KJ-Luar-Materi.01`, `KT-Luar-Materi.01` | Yang tidak ada di daftar level. Tab "Luar" di Kanji Flashcard hanya tampil kalau ada isinya |

## Cara kerjanya

- Highlight lalu Favorit langsung memasukkan kartunya ke paket sesuai levelnya, dan pesannya menyebut nama paketnya. Sebelumnya tanda favoritnya tidak
  ikut menyala, jadi highlight tidak pernah muncul di pilihan Favorit.
- Paket penuh (50) = paket berikutnya dibuat otomatis. Folder tersimpan di `material_packs`, kartunya di `study_cards.pack_id`.
- Tanda favorit dimatikan = kartunya keluar. Kartu lain tidak bergeser, tempat kosongnya dipakai kartu berikutnya.
- Level kotoba yang diubah siswa memindahkan kartunya ke paket level itu. Level selalu perkiraan.
- Jadwal ulangnya satu: kanji yang diingat di Paket Materi juga ingat di paket resminya. "Semua paket" hanya menghitung paket resmi.
- Migrasi `f8c0e2a4b6d1` membagi yang sudah tersimpan menurut waktu disimpan, dan menyalakan tanda favorit highlight lama.

Tempatnya: Kanji Flashcard, bagian "Dari materi dan favoritmu" di atas daftar level, dan Vocabulary Flashcard (tab Latihan Vocabulary Master Class,
"Kartu lain di luar materi ini", pilihan "Dari materi"). Kode `KT` hanya untuk paket ini, kode materi kosakata di Tambah Materi tetap `KK` (aturan 51).

API: `GET /kanji-library/packs` memakai `name` dan `material`, `pack` di `GET /kanji-library/study` berisi nama paket, `GET /vocab/packs`, `pack_id` di
`GET /vocab/my`, dan `pack` di jawaban `POST /collect/quick`.

Dijaga `backend/tests/test_material_packs.py` dan `e2e/kanji-flashcard.mjs` sampai 360 px.

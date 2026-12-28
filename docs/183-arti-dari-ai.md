# 183. Arti dari AI dan tautan di Ruang kendali

Diminta user 2026-12-28 17:49 WIB: tanda "AI, perlu dicek" belum punya tempat pemeriksaan, dan setiap keterangan di Ruang kendali harus langsung membuka halaman asalnya.

## Memeriksa arti

- Tempatnya: Tambah Materi > Semua materi > Arti dari AI (`/course/add-material?section=all&meaning=1`), hanya akun official.
- Isinya arti kanji, kata, dan contoh kalimat dalam 11 bahasa. Bahasa Inggris tidak ada karena berasal dari kamus.
- Setiap baris: tulisan Jepang, arti Inggris, arti AI yang bisa diubah, dan satu tombol ("Sudah benar", atau "Simpan perbaikan" bila tulisannya diubah). Bisa juga sekaligus satu halaman (paling banyak 50) setelah ditanya.
- Yang diperiksa disimpan sebagai arti dari user (`origin = user`, `dictionary_glosses.checked_at`, atau `checked` di `ai_text_results`), jadi tandanya hilang di semua tempat dan AI tidak menulisnya lagi.
- `was` di permintaan harus sama dengan tulisan di server. Kalau berbeda, arti itu tidak disimpan dan dilaporkan.
- Kata milik pribadi siswa tidak ikut di daftar.
- Migrasi `d183c5a7e9b2` menambah `checked_at` dan mengisi kalimat Jepang di terjemahan contoh yang sudah ada. Terjemahan lama yang kalimatnya sudah tidak ditemukan tidak muncul di daftar.
- Belum termasuk: arti kalimat berita di Artikel & Bacaan, karena tersimpan di berkas situs (`content/dokkai-news-reading/`), bukan di database.

API: `GET /admin/meanings`, `GET /admin/meanings/items`, `POST /admin/meanings/check`.

## Ruang kendali

- "Perlu disetujui" ikut menghitung arti yang belum diperiksa.
- Setiap baris di panel, nama siswa, sakelar, dan ruang mesin adalah tautan ke halaman asalnya, tepat di bagiannya.
- Akun tanpa ID Siswa belum punya absensi, jadi barisnya membuka nama itu di daftar siswa.
- `useArrive()` menahan layar di bagian yang dituju sampai isinya selesai dimuat, dan berhenti begitu pembaca menggulir sendiri.

## Uji

`e2e/meaning-check.mjs`, `e2e/control-room.mjs` (`ONLY=links` membuka semua tautannya), `backend/tests/test_meaning_checks.py`.

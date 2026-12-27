# 152. Subtitle 12 bahasa untuk semua pembahasan

Permintaan user 2026-12-27 12:21 WIB: "Tidak semua bagian situs punya 12 bahasa. Subtitle, buat subtitle nya". Dibaca sebagai: setiap pembahasan yang tayang benar-benar punya subtitle dalam 12 bahasa. Menu situs dalam 12 bahasa tidak termasuk.

## Yang kurang sebelumnya
- Pilihannya sudah 12 bahasa (docs/102), tetapi terjemahannya baru dibuat saat siswa pertama memilih bahasa itu. Siswa itu menunggu, dan bila jatah AI habis subtitle itu gagal.
- Kalimat yang dilewati AI (paling banyak 20% per permintaan) disimpan kosong dan tidak pernah diminta lagi.
- Bahasanya hanya terlihat di dalam menu roda gigi. Tombol subtitle sendiri hanya menampilkan ucapan aslinya.

## Sekarang
- **Tambah Materi > Video Sensei > Subtitle 12 bahasa**: jumlah pembahasan yang lengkap per bahasa, daftar yang belum lengkap, dan tombol "Lengkapi semua subtitle". Perkiraan permintaan AI tertulis sebelum dinyalakan.
- Sesudah dinyalakan, server mengerjakannya satu per satu di latar belakang (`services/subtitle_fill.py`). Pembahasan baru dan kalimat yang diubah admin ikut dilengkapi sendiri.
- Kalimat yang dulu kosong diminta lagi.
- Di ruang kelas, tombol subtitle langsung memperlihatkan 12 bahasanya, semuanya terlihat tanpa digulung.
- Papan bersuara memakai naskahnya sendiri untuk Indonesia, Jepang, dan Inggris, jadi hanya sembilan bahasa yang diterjemahkan.

## Batas pemakaian AI
- Paling banyak `SUBTITLE_FILL_DAILY_LIMIT` permintaan per 24 jam (bawaan 100), satu permintaan setiap 15 detik lebih.
- Jatah AI habis atau layanannya bermasalah = berhenti satu jam, lalu dilanjutkan sendiri. "Coba lagi sekarang" menghapus jeda itu.
- Satu bahasa di satu pembahasan yang gagal dua kali dilewati selama tujuh hari.
- Google tidak menulis satu angka tetap untuk batas paket gratis Gemini, batasnya per proyek dan terlihat di AI Studio (https://ai.google.dev/gemini-api/docs/rate-limits).
- Video pendek sampai 30 kalimat memerlukan 12 sampai 21 permintaan untuk 12 bahasa.

Tidak ada tabel baru. Setiap percobaan dicatat di audit log (`subtitle.fill`), dan nyala atau matinya di `site_settings`.

## Pengujian
`backend/tests/test_subtitle_fill.py` dan `e2e/subtitle-fill.mjs` dengan `e2e/subtitle-fill-seed.py`. Semuanya memakai AI tiruan, mutu terjemahan aslinya belum diperiksa penutur bahasanya.

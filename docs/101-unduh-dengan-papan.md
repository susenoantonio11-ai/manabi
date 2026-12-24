# 101. Unduh video Sensei lengkap dengan papan

Permintaan user 2026-12-24 19:42 WIB: unduhan versi dengan papan dibuat juga. Unduhan Sensei saja (docs/99) tetap ada.

## Cara memakai
Add Material > buka video > **Unduh dengan papan** atau **Unduh Sensei saja**. Hanya admin. Papan yang sedang diedit harus disimpan dulu. Selama papannya digambar dan dikirim, halaman harus tetap terbuka.

## Cara kerja
1. Halaman memasang papan yang sama dengan pemutar di bingkai tersembunyi selebar 1200 px, lalu menggambarnya satu kali untuk setiap tulisan yang muncul (`video-film.tsx`, `lib/dom-picture.ts`). Karena komponennya sama, format papan (docs/100), susunan admin (docs/98), dan papan soal ikut apa adanya, dan hasilnya sama dari komputer maupun ponsel.
2. Gambar dan letak Sensei dikirim sebagai satu berkas ke object storage.
3. AI Worker menempelkan Sensei di atasnya, memunculkan tulisan pada detiknya, dan menyalin suaranya (`worker/sensei_film.py`). Hasilnya MP4 lebar 1920 px.

`GET /admin/explainer-videos/{id}/download-board` menjawab `draw`, `making`, atau `ready`. Nama berkas mengikuti isi papan dan versi situs, jadi papan yang berubah otomatis dibuatkan video baru, sedangkan yang sama tidak dibuat dua kali. Berkas lama dihapus. Tidak ada kolom database baru.

Cara menyusun video di `sensei_film.py` berubah = naikkan `FILM` di `video_download.py`.

## Batas
- Diuji di Chromium. Safari dan Firefox belum diuji.
- Bentuk videonya mengikuti papan (1920 x 692), bukan 16:9.

Uji: `backend/tests/test_explainer_videos.py`, `e2e/video-board-download.mjs`.

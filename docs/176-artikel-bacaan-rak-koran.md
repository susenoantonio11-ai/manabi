# 176. Artikel & Bacaan sebagai rak koran dan ruang baca

Diminta user 2026-12-28 08:17 WIB (desain ulang), disuruh kerjakan 13:05 WIB. Desain: `/mnt/project-files/artikel-bacaan-desain/`.

## Halamannya

- `/practice/reading/library` = rak koran. Setiap berita satu koran dengan judul asli yang ditulis tegak, topik, menit, dan judul terjemahan di bawahnya.
  Bisa disaring menurut menit dan dicari. Berita yang belum selesai diberi pita merah. Di bawahnya riwayat membaca dan kata yang disimpan dari berita.
- `?article=<revisi>` = ruang baca. Baris alat: Dengar, Furigana, Arti, bahasa arti, Tulis tegak, ukuran tulisan, Kamus, Catatan, Buka di Smartboard. Menekan
  satu kalimat membuka artinya tepat di bawah kalimat itu, beserta Dengar, Simpan ke Catatan, dan Tanya Sensei.
- "Cari isinya": lima pertanyaan per berita, siswa menekan kalimat yang menjawabnya. "Kata penting": delapan kata, letaknya ditandai di berita.
- `?article=<revisi>&tab=board` = berita yang sama di Smart Classroom (`DokkaiLibrary`). Kembali dan Keluar pulang ke ruang bacanya (`onBack` di ClassShell).
- Tab Class, daftar Materi, dan foto yang tidak sesuai isi beritanya dihapus, jangan dikembalikan.

## Data

- Teks berita tetap hanya dari `content/dokkai-news`. Tambahannya di `content/dokkai-news-reading/<revisi>.json`: topik, judul terjemahan, judul koran, kata
  penting, pertanyaan, dan perbaikan furigana (`readings`) ditulis tangan dengan bantuan AI. `sentences` dibuat `python -m scripts.news_reading` dari folder backend.
- Nama orang dan tempat yang bacaannya tidak bisa dipastikan sengaja tanpa furigana.
- Menambah berita: daftarkan di `lib/dokkai-news.ts`, buat berkas tambahannya, jalankan skrip itu, daftarkan di `lib/news-reading.ts`.
  `backend/tests/test_news_reading.py` gagal bila ada kalimat yang tidak sama dengan berita atau dengan pembagian kalimat server.

## Arti, suara, dan riwayat

- Arti kalimat dari `/study/reader` (dibuat sekali untuk semua siswa, docs/135), bahasanya sama dengan pilihan "Bahasa arti" (docs/169).
- Suara hanya dari server (`read` di `useClassVoice`), kalimat yang dibacakan ditandai. Server mati = ditulis jujur.
- Riwayat membaca tersimpan di perangkat (`lib/dokkai-read-progress.ts`) dan halamannya menuliskannya. Catatan tersimpan di akun, sama dengan tab Catatan.

Dijaga `e2e/articles-reading.mjs` sampai 360 px dan `backend/tests/test_news_reading.py`.

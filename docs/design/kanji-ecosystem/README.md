# MANABI Kanji Ecosystem Package

Paket ini berisi empat mockup halaman yang dipisahkan satu per satu, master prompt Claude Code, referensi React/CSS, diagram alur, urutan implementasi, dan checklist QA.

## Mockup
1. `01_MOCKUPS/01_Kanji_Hub.png`
2. `01_MOCKUPS/02_Kanji_Learning_Class.png`
3. `01_MOCKUPS/03_Kanji_Practice_Class.png`
4. `01_MOCKUPS/04_Tambah_Materi_Kanji_Guru_Admin_Official.png`

## Aturan akses Tambah Materi
Tombol hanya tampil bagi Guru, Official, dan Admin. Berlaku di Kanji Learning Class dan Kanji Practice Class. Backend wajib memeriksa role; menyembunyikan tombol saja tidak cukup.

## Catatan
Kode adalah referensi desain untuk diadaptasi ke komponen MANABI yang sudah ada. Audit dahulu dan pertahankan fitur video penulisan Kanji, S3 Awan VPS, Media Library, Question Bank, serta fitur lintas kelas.

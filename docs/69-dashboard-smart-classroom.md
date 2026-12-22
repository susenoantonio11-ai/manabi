# Dashboard Smart Classroom (user 2026-12-22)

Halaman pertama setiap kelas, dari kit `MANABI_Smart_Classroom_Dashboard_Kit` dan mockup user. Header situs, lambang, alat samping, dan ruang Smart Classroom tidak diubah.

## Alur
- `/course/introduce-to-japanese`, Grammar, Kanji, Choukai (Learning dan Practice), Dokkai Practice, dan 5 kelas JFT membuka dashboard dulu.
- Masuk Smart Classroom dan 3 tombol fitur membuka ruang yang sudah ada. Keluar dari ruang kembali ke dashboard.
- Buka Roadmap Kelas membuka isi kelas (roadmap, Class, Slide, Materi, Latihan). Back dari isi kelas kembali ke dashboard.
- `?view=dashboard|class`. Tautan yang menunjuk materi (`lesson`, `point`, `char`, `q`, `tab`, `drill`) langsung ke isi kelas.

## Sumber data
| Panel | Sumber |
| --- | --- |
| Level, Modul, Pertemuan | kelas yang dibuka. Pertemuan = yang di URL atau pertama yang belum selesai |
| Estimasi Waktu | durasi audio (Choukai) atau lama sesi di Study Planner |
| Progress Modul, Ringkasan | aturan selesai kelas itu: Introduce/JFT ditandai selesai, Grammar dipahami, Kanji dikuasai (1 pertemuan = 10 kanji), Practice soal terjawab |
| Riwayat | Introduce/JFT: perangkat ini per akun (`doneAt`, `quiz`), Grammar: pola terakhir dipelajari, Choukai Learning: sesi selesai, lainnya: `GET /practice/class-history?category&level` |
| Rata-rata Kuis | hanya sesi yang selesai dinilai. Belum ada = "Belum cukup data" |
| Jadwal, Target selesai | Study Planner (`GET /planner`), disaring menurut jenis kelas |

`class-history` hanya memuat sesi milik akun yang login, tidak memuat mock exam atau sesi campuran. Menit = jeda antar jawaban, tiap jeda paling lama 5 menit.

## Video Panduan
Rekaman layar asli tanpa suara, teks bahasa Indonesia, dibuat ulang dengan `e2e/record-classroom-guide.mjs` bila tampilan berubah.

## Batasan
- Riwayat Introduce to Japanese dan JFT tersimpan di perangkat, belum di server. Pertemuan yang ditandai selesai sebelum fitur ini tampil "Tanpa tanggal".
- Artikel & Bacaan dan Add Material tidak memakai dashboard.

Tes: `e2e/class-dashboard.mjs` (1440 dan 390), `backend/tests/test_practice.py`.

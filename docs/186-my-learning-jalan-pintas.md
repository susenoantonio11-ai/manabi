# 186. My Learning sebagai jalan pintas belajar

Diminta user 2026-12-28 19:03 WIB (ramping, rapor dihapus, menjadi jalan pintas siswa, sertifikat cukup satu panel "Not available yet, coming soon" yang mengikuti language switcher). Desain disetujui 19:45 WIB dengan tambahan pengingat jadwal ujian di paling atas, lebih kecil dan tidak meniru gaya Smart Exam Room.

## Urutan halaman `/my-learning`

1. Pengingat ujian satu baris (`exam-line.tsx`). Tanggalnya sama dengan pengingat di `/exam` (`useExamDate`), belum diisi = ditanya, tidak pernah ditebak.
2. Judul, lalu pita kuning: pelajaran terakhir dengan tombol merah Lanjutkan, dan paling banyak dua hal berikutnya (kartu yang waktunya diulang, kemampuan terendah, soal yang masih salah).
3. Enam kelas dengan kemajuannya (`#program`), di sebelah latihan dan ujian.
4. Empat catatan terbaru (`#catatan`) dan tautan simpanan. "Buka buku catatan" membuka buku catatan (docs/184) di tempat yang sama.
5. Kemampuan bulan ini (`#kemampuan`), setiap baris menuju latihannya.
6. Panel Absensi satu baris (`#absensi`), diklik membuka tabelnya, dan panel sertifikat yang belum tersedia.

`/my-learning?siswa=ID` tetap membuka absensi siswa untuk akun official.

## Yang dihapus

Rapor (panel, kertas, tautan publik `/rapor/[code]`, bagikan, menu di header), kartu siswa, pilihan 10/25/45 menit, daftar per program dengan syarat dan kertas sertifikatnya, kalender cap, grafik menuju ujian, dan rak lama. `/rapor/:code` dialihkan ke `/my-learning`.

## Yang tetap

- `/sertifikat/[code]` dan API sertifikat, supaya sertifikat yang pernah terbit tetap bisa diperiksa.
- `GET /my-learning/report`, `/attendance`, dan `/presence`, karena dipakai aplikasi Android.
- Tabel `report_shares` (tidak ada migrasi), hanya tidak dipakai lagi.

## Data

`GET /my-learning` (`services/my_learning.py: overview`) menghitung semua angkanya dari data siswa. Kemajuan Introduce to Japanese, Reading, dan Daily Conversation tersimpan di perangkat siswa, dan halamannya menuliskan itu.

## Tes

`backend/tests/test_my_learning.py`, `e2e/my-learning.mjs` (1440, 820, 390, 360 px, tiga bahasa), dan `e2e/save-notes.mjs`.

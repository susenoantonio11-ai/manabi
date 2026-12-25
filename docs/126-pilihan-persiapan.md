# 126. Pilihan Persiapan di Smart Exam Room

Diminta user 2026-12-25 21:36 WIB, konsepnya "seperti class exam saja, ketika di klik muncul banyak pilihan" (21:37), "halaman lama di hapus saja" (21:38), disetujui 21:59 WIB.

## Yang berubah
- `/exam` > Persiapan: pilihan Ujian, Kelas (lima kelas atau Semua), Level (JLPT saja), Cara belajar (Pelajaran, Latihan, Soal ujian), lalu waktu 10, 25, 45 menit atau jenis latihan. Kartu 準備 menampilkan yang sudah dikuasai, pelajaran berikutnya, isi menitnya, dan "Jalan ke ujian".
- `/course/jlpt/n5` sampai `n1` dihapus. Alamat lama dan `/course/jlpt?level=N` dialihkan ke `/exam?type=prep&level=N#pilih`. `/course/jlpt` dan `/course/jlpt/choukai` tetap.
- Halaman depan kelas membaca `?minutes=`, jadi waktu dari kartu sudah terpilih di sana.

## Sumber data
| Isi | Asal |
| --- | --- |
| Dikuasai: kanji, kosakata, grammar | `GET /jlpt/overview` |
| Dikuasai: reading, choukai, JFT | catatan belajar di perangkat siswa |
| Pelajaran berikutnya | `/kanji-library/modules`, `/vocab/sets`, `/grammar`, atau catatan perangkat |
| Soal siap | `/learning-materials/catalog`, materi yang sama dengan tab Latihan |
| Saran kelas | simulasi JLPT terakhir di level yang dipilih |

## Mengganti tujuan tombol
Semua alamat ada di `frontend/src/lib/prep-links.ts`: `prepLessonHref`, `prepDrillHref`, `prepMixedHref`, `prepExamHref`. Bila ruang belajar persiapan nanti disetujui, cukup berkas itu yang diubah.

## Belum ada
- Audio Choukai JFT: tombol mati, diarahkan ke Choukai N5.
- Soal ujian di level yang belum punya soal: tombol mati, diarahkan ke Latihan.

Tes: `e2e/exam-prep.mjs`, `e2e/jlpt-hub.mjs`, `e2e/removed-pages.mjs`.

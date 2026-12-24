# 46. JLPT Hub (Course > JLPT, `/course/jlpt`)

> Tampilan ini diganti pada 2026-12-24, lihat docs/105. API dan sumber data di bawah masih berlaku.

Kit: `~/Downloads/MANABI_JLPT_Integration_Package` (salinan di `docs/design/jlpt-hub`). Mockup dan CSS kit dipakai
sebagai acuan tata letak. JLPT Hub adalah lapisan navigasi, perencanaan, dan evaluasi di atas modul yang sudah ada,
BUKAN sistem konten kedua. Tidak ada tabel konten baru dan tidak ada salinan soal/materi.

## Pemetaan elemen dashboard -> sumber data
| Elemen | Sumber nyata |
|---|---|
| Kartu JLPT di `/course` | `COURSE_PROGRAMS` di `components/course/course-dashboard.tsx` -> `/course/jlpt` |
| Countdown | HANYA `user_settings.target_exam_date` yang dipilih pengguna sendiri lewat kalender (tombol "Pilih Tanggal Ujian" membuka date picker dan langsung menyimpan). Tidak ada jadwal admin (keputusan user 2026-12-20 19:50 WIB). Tanpa tanggal: "Tanggal ujian belum diatur". Hari dihitung per tanggal di zona waktu learner. Lewat tanggal: state "sudah lewat" + ajakan memilih tanggal baru. |
| Pengingat 30/14/7/3/1 hari | Lonceng topbar (`notification-bell.tsx`) dari `target_exam_date`, satu entri per jendela. |
| Lihat Rencana Belajar | Study Planner `/planner` (sudah ada). Membuat rencana juga mengisi target level dan tanggal. |
| Target Saya | `user_settings.target_jlpt_level` (baru, nullable), fallback `student_accounts.target_level` dari pendaftaran Student ID. |
| Kesiapan Ujian | Akurasi jawaban latihan learner pada level terpilih (sesi Learning Center/Mock + Choukai Studio), baru tampil setelah minimal 30 jawaban. Estimasi, bukan jaminan lulus. |
| Pilih Level: materi | Katalog Learning Materials (`learning_catalog_service.catalog`, hanya materi published dari Question Bank). |
| Pilih Level: progres | Kosakata + kanji + grammar yang berstatus dikuasai / total item level itu (Vocabulary, Kanji, Grammar Library). |
| Modul (6) | Vocabulary `/library/vocabulary?tab=jlpt&level=`, Kanji `/kanji?level=`, Grammar `/grammar?level=`, Reading `/practice/reading?level=`, Choukai `/practice/choukai?level=`, Mock Exam `/mock-exam?level=`. Reading, Choukai, dan Mock Exam kini membaca `?level`. |
| Progres per Kompetensi | `user_answers` x `questions.category` untuk sesi dengan level itu (Moji Goi = kanji + kosakata), ditambah Choukai Studio. |
| Terakhir Kali Belajar, Riwayat | `exam_sessions` + `choukai_attempts` milik learner (bukan yang dibatalkan). "Lihat Semua" -> `/analytics` (My Journey). |
| Rekomendasi Manabi Sensei | Kompetensi terlemah (min. 5 jawaban, < 80%) atau kompetensi yang punya materi tapi belum pernah dikerjakan. Ikon `MANABI_SENSEI.icon`. |

## API
- `GET /api/v1/jlpt/overview?level=1..5` (gerbang Student Portal).
- `PATCH /api/v1/users/me/settings` menerima `target_jlpt_level`.
- Migrasi `e5a7c9d1f3b4` hanya menambah satu kolom nullable.

## Aturan permanen yang tetap berlaku
Back button + breadcrumb, panel Roadmap Persiapan dengan Sembunyikan/Tampilkan (konten melebar, tanpa kolom kosong),
semua teks hitam (merah hanya garis/bar/border/tag), ikon resmi Manabi Sensei, sidebar/header tidak disentuh.
Angka contoh mockup (72%, 85%, 30 hari, 4 Juli 2027, 124 materi) sengaja tidak dipakai. Tidak ada tanggal ujian yang ditanam
di kode: pengguna menentukan tanggalnya sendiri.

## Tes
- Backend: `tests/test_jlpt_hub.py`.
- E2E lokal: `e2e/jlpt-hub.mjs` (akun admin demo).

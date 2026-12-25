# 72. Smart Exam Room (Exam Simulation)

> Halaman utama `/exam` diganti pada 2026-12-25, lihat docs/120. Catatan ini tetap berlaku untuk riwayat dan pengaturan ujian.

Permintaan user 2026-12-22: halaman landing Exam Simulation baru sesuai mockup "Smart Exam Room Dashboard", kartu
"Take a Simulation Exam" memakai gambar user, dan semua halaman Mock Exam Center dan Exam Class lama dihapus.
Dokumen 21 dan 22 (tampilan lama) tidak berlaku lagi untuk halaman ini.

## Halaman

`/exam` (`components/exam/exam-room.tsx`, gaya `exam-room.css`) memakai container bersama (docs/63).

| Tab | Alamat | Isi |
| --- | --- | --- |
| Dasbor | `/exam` | Kartu gambar, Ujian Cepat, Pilih Ujianmu, Jadwal, Analitik. Kanan: Progres Ujian, Hasil Terakhir, Fitur Cerdas |
| Daftar Ujian | `?tab=list` | Semua ujian dengan jumlah soal yang siap |
| Mock Exam | `?tab=mock&type=jft, class, quiz` | Pengaturan sebelum mulai. JLPT punya halaman sendiri, `/exam/jlpt` (docs/76) |
| Bank Soal | `/resources/question-bank` | Hanya admin |
| Hasil Ujian | `?tab=results` | Riwayat semua jenis ujian |
| Analitik | `/analytics` | Halaman yang sudah ada |
| Pengaturan | `?tab=settings` | Pilihan awal, disimpan di perangkat (`manabi.exam.settings`) |

Tautan ke ujian dari halaman lain selalu lewat `examSetupHref()` di `lib/exam-room.ts`.

## Aturan

- Gambar kartu (`public/exam/take-simulation-exam-*.webp`) utuh, hanya tepi putih di luar kartu yang dibuang. Tombol di
  dalam gambar adalah tautan transparan di atasnya. Di ponsel ada tombol dan teks asli di bawah gambar.
- Hanya data nyata: jadwal dari Study Planner, progres dan hasil dari sesi ujian, analitik dari `/analytics`.
- Tamu boleh melihat halaman, memulai ujian mengarah ke login. API tetap butuh ID Siswa dan program aktif.
- Semua teks hitam (merah hanya aksen), ikon momiji, tanpa sakura.

## Simulasi JFT

`POST /learning-materials/session` dengan `mode: "exam"`, `exam_type: "jft"`, `time_limit_minutes`. Soal diambil dari
materi JFT yang sudah terbit. Belum ada materi = pesan jujur dengan tautan ke kelas JFT.

## Yang dihapus

`/mock-exam` (dialihkan ke `/exam/jlpt`, docs/76), `practice-center.tsx`, `mock-exam.tsx`, gambar latar gion-festival
dan samurai-torii. `/mock-exam/session/[id]` tetap ada karena itu ruang ujian yang sedang dikerjakan dan hasilnya.

Tes: `e2e/exam-room.mjs`, `tests/test_question_bank_workflow.py`.

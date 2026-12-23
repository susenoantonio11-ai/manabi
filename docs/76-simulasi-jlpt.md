# 76. Simulasi JLPT

Permintaan user 2026-12-23 (kit `MANABI_JLPT_Simulation_Kit`): alur Smart Exam Room, persiapan ujian, lalu ruang
simulasi seperti ujian JLPT sesungguhnya. Margin kiri dan kanan mengikuti container bersama (docs/63), bukan ukuran kit.

## Alur

| Langkah | Alamat | Komponen |
| --- | --- | --- |
| Smart Exam Room | `/exam` | tetap, docs/72 |
| Persiapan | `/exam/jlpt?level=1..5` | `components/exam/jlpt-setup.tsx` |
| Ruang simulasi | `/mock-exam/session/[id]` | `jlpt-simulation.tsx`, `jlpt-question.tsx`, `jlpt-tools.tsx`, `use-simulation.ts` |
| Hasil | alamat yang sama setelah selesai | `jlpt-result.tsx` |

`/mock-exam` dan `/exam?type=jlpt` dialihkan ke `/exam/jlpt`. Form JLPT dan ruang ujian lama (`mock-exam-session.tsx`)
dihapus. Mode JFT, Ujian Kelas, dan kuis di Smart Exam Room tidak berubah.

## Aturan

- Menit dan bagian tiap level hanya dari `services/mock_blueprint.py` (`GET /practice/mock/blueprints`). Versi struktur
  (`blueprint_version`) disimpan di setiap sesi.
- Soal hanya dari Question Bank yang sudah terbit. Bila soal kurang, jumlah soal dan waktu menyusut dan ditulis jujur.
- Waktu per bagian dihitung server. Jawaban, tanda, dan catatan tetap ada setelah halaman dimuat ulang, dan jawaban
  saat luring dikirim ulang saat tersambung.
- Bagian yang ditutup tidak bisa dibuka lagi. Kunci jawaban tidak dikirim sebelum simulasi selesai.
- Audio Choukai diputar sekali (`audio_replay: "once"`) atau bebas, dipilih siswa sebelum mulai.
- Peserta: nama sendiri dan jumlah akun lain yang aktif di level yang sama dalam 60 detik terakhir, tanpa identitas.
- Laporan soal (`question_reports`) masuk ke Question Bank, hanya admin yang bisa melihat dan menutupnya.
- Semua teks hitam kecuali di atas tombol merah. Selalu ditulis bahwa ini latihan, bukan ujian resmi.

Tes: `e2e/jlpt-simulation.mjs`, `tests/test_practice.py`.

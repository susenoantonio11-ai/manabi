# Smart Exam Room sebagai pusat terpadu

Desain disetujui user 2026-12-25 16:24 WIB. Menggantikan dasbor di docs/72.

## Isi `/exam` (`components/exam/exam-center.tsx`)

| Bagian | Berkas | Data |
| --- | --- | --- |
| Kartu ujian 受験票: persiapan, simulasi JLPT dan JFT, ujian kelas, kuis | `exam-ticket.tsx` | jumlah soal yang siap dari server |
| Kuis dan ujian per kelas | `exam-studio.tsx` | contoh soal |
| Jatah detik per soal, bel ujian | `exam-center.tsx`, `school-bell.ts` | `exam-format.ts` |
| Studio Choukai | `exam-studio.tsx` | percakapan Choukai Master Class |
| Lembar jawaban dan jalan pulang | `exam-sheet.tsx` | simulasi JLPT terakhir per level |
| Tujuan dan jadwal mingguan | `exam-goal.tsx` | Study Planner |

Riwayat dan pengaturan tetap di `/exam?tab=results` dan `/exam?tab=settings`. Pilihan simulasi JLPT yang lengkap tetap di `/exam/jlpt`.

## Jalan pulang

1. Nomor yang salah berwarna kuning. Menekannya membuka jawaban siswa dan jawaban yang benar.
2. Kenapa salah, dari pembahasan di Question Bank. Belum ada = ditulis belum ada.
3. Pelajaran di Master Class yang sesuai.
4. Kuis ulang dengan soal yang sama (`POST /practice/sessions`, `question_ids`).
5. Jawaban benar membuat nomornya hijau (`recovered` di `SessionItemOut`) dan hitungannya naik. Nilai simulasinya tidak berubah.

## Format JLPT

N5 67, N4 85, N3 101, N2 101, N1 96 soal. Situs jlpt.jp sedang dalam pemeliharaan saat angka ini disusun, jadi sumbernya sekunder
dan perlu dicocokkan lagi. Jumlah resmi bisa sedikit berbeda tiap ujian. Soal yang kurang membuat simulasi lebih pendek dengan
waktu yang disesuaikan, tidak pernah diisi soal karangan.

## Dihapus

Dasbor, Daftar Ujian, form ujian lama, gambar `public/exam/`, dan robot berkimono di semua halaman (diganti foto Sensei).
`/mock-exam` dialihkan ke `/exam?type=jlpt`.

Tes: `e2e/exam-room.mjs`, `tests/test_practice.py`.

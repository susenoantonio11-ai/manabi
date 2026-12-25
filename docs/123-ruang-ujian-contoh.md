# 123. Ruang ujian dengan soal contoh untuk akun official

Diminta user 2026-12-25 20:12 WIB: membuka tombol "Enter the exam room" supaya isi setiap ruang (simulasi, ujian kelas, kuis) bisa dilihat.

- Akun admin selalu bisa membuka ruangnya dari kartu ujian di `/exam`. Bila soal nyata belum cukup, tombol merah membuka ruang dengan soal contoh. Bila sudah cukup, tombol merah tetap memulai ujian nyata dan soal contoh ada di tautan di bawahnya.
- Siswa tidak melihat pilihan ini. Batas minimal soal untuk siswa tidak berubah.
- Ruangnya komponen yang sama dengan ruang siswa. Permintaan ke `/practice/sessions/*` dijawab `sessionApi` di `frontend/src/lib/exam-preview.ts` dari `sessionStorage`, jadi tidak ada sesi, jawaban, atau nilai yang masuk database, riwayat, dan analitik.
- Semua ruang contoh menampilkan `PreviewNotice`. Soalnya 20 buah buatan MANABI, empat per kelas, sama untuk semua level.
- Laporan soal dan analisis AI tidak berjalan di ruang contoh dan mengatakannya.
- Fitur baru di ruang ujian memakai `sessionApi`, bukan `api`, supaya ruang contoh ikut berjalan.

## Level soal
Level satu soal hanya dari `practice_service.question_level`: materi Learning Materials, lalu koleksi Question Bank, folder soal, dan folder dokumen. Sebelumnya kartu ujian hanya melihat folder soal, jadi Grammar N1 tertulis 0 soal walau materinya sudah terbit.

Tes: `e2e/exam-preview.mjs`, `test_level_follows_material_and_collection`.

# 128. Persiapan ujian per kategori

Diminta user 2026-12-26 04:49 WIB, desain disetujui dan disuruh kerjakan 05:23 WIB.

## Masalah yang diperbaiki
Pilihan Persiapan di Smart Exam Room sebelumnya membuka Smart Classroom, padahal soal di sana per materi. Persiapan ujian harus berisi soal keseluruhan per kategori, lengkap dengan analisis, pembahasan, dan alat bantu. Latihan per materi tetap di Smart Classroom.

## Halaman `/exam/prep`
`?exam=jlpt&level=3&class=grammar` (`all` = semua kelas), atau `?exam=jft&class=vocabulary`. `take` (weak, again, fresh) dan `count` (10, exam, own) membawa pilihan dari kartu.

1. **Semua soal di satu lembar**: satu lingkaran satu soal, dikelompokkan menurut 問題. Hijau penuh bisa sendiri, garis hijau benar dengan bantuan, kuning perlu diulang, kosong belum dikerjakan. Halaman Semua dikelompokkan per kelas.
2. **Susun soalmu** (`prep-setup.tsx`): soal yang diambil, banyaknya (10, 20, seperti ujian, isi sendiri), dengan atau tanpa bantuan. Pembagian per 問題 mengikuti ujian. Komponen ini sengaja berdiri sendiri karena akan diganti pengaturan universal bila desainnya disetujui user.
3. **Analisis**: benar per bentuk soal, dan yang tertukar atau waktu per bentuk soal sesuai kelasnya, dengan tombol latihan.
4. **Pembahasan soal yang salah**: jawaban siswa, jawaban benar, alasan tersimpan, Hiragana, Dengar, Terjemahan, Kamus, Bongkar soal, Tanya Sensei, Kerjakan lagi.
5. **Kapan siap ujian kelas** dan satu papan hijau menuju Smart Classroom sebagai pilihan.

Soalnya dikerjakan di Ruang Belajar (docs/127), nomornya dikelompokkan per 問題, dan pulangnya ke halaman persiapan. Papan Smart Classroom di Ruang Belajar pindah ke paling bawah.

## Kartu di Smart Exam Room
Ujian, Kelas, Level, Bentuk soal, Banyaknya. Pilihan lama (Pelajaran, Latihan, waktu 10, 25, 45 menit) dihapus dari kartu, waktu tetap ada di halaman depan kelas. Level tanpa soal menawarkan level terdekat yang sudah ada soalnya.

## Server
- `GET /practice/prep`: jumlah soal dan hasil siswa per 問題, serta bahan analisis.
- `GET /practice/prep/misses`: soal yang jawaban terakhirnya masih salah, kunci hanya untuk soal yang sudah dijawab.
- `POST /practice/prep/session`: menyusun sesi belajar.
- `services/exam_prep.py`. Tanpa migrasi database.

## Kejujuran data
Angka hanya dari jawaban siswa. Belum ada jawaban atau tamu melihat contoh yang ditandai contoh. Level tanpa soal ditulis belum ada.

## Tes
`backend/tests/test_exam_prep.py`, `e2e/prep-page.mjs`, `e2e/exam-prep.mjs` (sesudah prep-page), `e2e/study-room.mjs`. Pemeriksa tulisan bertumpuk ada di `e2e/messy.mjs`.

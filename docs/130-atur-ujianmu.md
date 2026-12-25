# 130. Menu Atur ujianmu

Diminta user 2026-12-26 05:00 WIB (satu pengaturan untuk semua jenis ujian), dikoreksi 05:22, dan disuruh kerjakan 05:43 WIB. Koreksi 05:48: jumlah soal dari format ujian resmi, bukan dari pola soal. Tambahan 05:54 dan 05:55: riwayat soal otomatis, buat baru atau lanjutkan.

## Halaman `/exam/setup`
`?type=prep|jlpt|jft|class|quiz`, dengan `level`, `category` (`all` = semua kelas), `exam=jft` untuk Persiapan, dan `from=saved` untuk membuka riwayat. `/exam/jlpt` lama dihapus dan dialihkan ke sini.

1. **Jadwal**: kertas atau bagian ujian, jumlah tiap 問題, dan jam selesainya. Bagian bisa dimatikan.
2. **Aturan main**: asal soal, soal yang diambil, waktu, suara, bantuan membaca, jawaban dibuka, kunci jawaban, analisis.
3. **Kartu**: ringkasan yang ikut berubah. Pilihan bisa diingat di perangkat siswa.

## Susun otomatis
1. **Jumlah per jenis soal** dari `MONDAI` (JLPT) dan `JFT_FORMAT` di `mock_blueprint.py`. JFT-Basic hanya mengumumkan empat bagian, jadi pembagian per jenisnya dibagi rata dan selalu disebut perkiraan.
2. **Jenis setiap soal** dikenali di `question_kind.py`: jenis yang tertulis di Question Bank lebih dulu, lalu gambar, petunjuk soal, pilihan jawaban, dan panjang bacaan.
3. **Undian** di `question_sampler.py`. Di setiap jenis, paket diundi dulu dengan peluang yang makin kecil kalau paket itu sudah terambil, lalu soalnya diundi dengan bobot kesegaran: soal yang belum pernah dikerjakan paling besar peluangnya, soal yang baru dikerjakan paling kecil. Soal dengan bacaan yang sama diambil bersama. Seed disimpan, jadi susunan yang terlihat sama dengan yang dikerjakan.
4. Kalau satu jenis kurang soalnya, kekurangannya diisi jenis lain di kelas yang sama. Kalau tetap kurang, jumlahnya ditulis apa adanya dan waktunya ikut menyesuaikan.

## Riwayat
Setiap soal otomatis disimpan bersama sesinya (`config.rules.set`), tanpa migrasi database. Yang belum selesai dibuka lagi di tempat terakhir, yang sudah selesai diulang dengan soal yang sama persis.

## Jawaban dibuka
Setelah setiap soal, setelah setiap bagian, atau setelah semua selesai, dijaga server (`reveal_of` di `practice_service.py`). Bagian yang sudah dibuka tidak bisa dijawab lagi.

## Persiapan
Tanpa batas waktu dan jawaban dibuka setelah setiap soal = Ruang Belajar (docs/127), pulangnya ke halaman Persiapan (docs/129). Selain itu dikerjakan di ruang ujian. Panel "Susun soalmu" di halaman Persiapan tetap sebagai pilihan cepat.

## Tes
`backend/tests/test_question_sampler.py`, `backend/tests/test_exam_setup.py`, `e2e/exam-setup-seed.py` lalu `e2e/exam-setup.mjs`.

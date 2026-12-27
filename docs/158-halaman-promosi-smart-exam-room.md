# 158. Halaman promosi Smart Exam Room

Diminta user 2026-12-27 13:36 WIB. Rancangan pertama diganti sebelum tayang (user 16:31 WIB: "berikan design baru dulu"). Layar pertama berupa
video ruang ujian disetujui 17:05 WIB, satu halaman penuh 17:11 WIB ("oke setuju"), bersama permintaan menampilkan banyaknya paket dan soal per level.
Nama di kartu peserta "Manabi" (13:53 WIB).

## Siapa melihat apa

`/exam` tetap satu alamat, isinya mengikuti siapa yang membukanya.

| Pembuka | Yang tampil |
| --- | --- |
| Tamu yang membuka menu Smart Exam Room | Halaman promosi penuh |
| Siswa | Kartu ujian di atas, lembar jawaban, tujuan, lalu isi promosinya tanpa papan ruang karena ruangnya dipilih di kartu |
| Tamu dari tautan yang membawa pilihan (`?type=`, `?level=`, `?category=`, `?exam=`, `?open=`) | Sama seperti siswa, supaya kartu yang dituju langsung terlihat |

Urutannya: video ruang ujian dengan lima bagian, 試験会場 dengan daftar ruang N5 sampai N1 dan JFT, jumlah paket dan soal, latihan sebelum diuji
(準備, 小テスト, クラス試験) dengan perbandingannya, hasil yang asli, lalu papan 合格発表.

- Tombol utama tamu menuju pendaftaran. Tombol masuk ruang ujian tetap hanya di kartu ujian (aturan 103).
- Waktu dan jatah detik di papan ruang dari `exam-format.ts`.
- Contoh soal per kelas dan Studio Choukai ada di `/exam?tab=samples`, alamatnya lewat `examSamplesHref()`.

## Jumlah paket dan soal

- Selalu dihitung server dari bank soal (`services/exam_stock.py`), dengan kumpulan soal yang sama dengan menu Atur ujianmu dan hanya soal yang
  terlihat oleh semua siswa. Disimpan 10 menit di memori. Tidak pernah diketik.
- Paket = sumber soal yang berisi paling sedikit 5 soal. Paket bisa berisi satu kelas saja, jadi dibedakan dari simulasi penuh.
- Simulasi penuh = berapa kali simulasi bisa disusun tanpa soal yang sama, ditentukan kelas yang soalnya paling sedikit. Soal buku tidak ikut (aturan 115).
- Akun official melihat semua level beserta angkanya di halaman itu juga, lalu mencentang level yang boleh dilihat pengunjung (Simpan lalu Tersimpan).
  Awalnya belum ada yang dicentang, jadi pengunjung belum melihat bagian ini. Claude tidak mencentangnya atas nama user.
- `GET /site/exam-stock` hanya mengirim level yang dicentang, `GET` dan `PUT /admin/site/exam-stock` khusus akun official.

## Video

- `public/exam/promo/ruang-{id,en,ja}.mp4`, 40 detik, tanpa suara, direkam dari ruang yang sebenarnya dengan soal contoh (`e2e/record-exam-tour.mjs`).
  Berkasnya baru dimuat setelah tombol putar ditekan. Tampilan ruang berubah = rekam ulang, lalu salin detiknya ke `TOUR` di `shots.ts`.
- Bisa diganti lewat Kelola Video, tempat `exam-promo`. Lima penanda waktu hanya tampil di video bawaan karena isinya diketahui.
- Gambar hasil diambil dengan `e2e/capture-exam-promo.mjs`.

## Yang sengaja tidak dijanjikan

Alasan setiap jawaban salah (aturan 105), jumlah siswa, testimoni, dan harga.

## Pemeriksaan

`backend/tests/test_exam_stock.py`, `e2e/exam-promo.mjs` (tamu, siswa, akun official, tiga bahasa, 1920 sampai 360 px), dan `e2e/exam-room.mjs`.

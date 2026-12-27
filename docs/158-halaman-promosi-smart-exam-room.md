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

Urutannya: video ruang ujian dengan lima bagian, 試験会場 dengan daftar ruang N5 sampai N1 dan JFT, dasbor bank soal, latihan sebelum diuji
(準備, 小テスト, クラス試験) dengan perbandingannya, hasil yang asli, lalu papan 合格発表.

- Tombol utama tamu menuju pendaftaran. Tombol masuk ruang ujian tetap hanya di kartu ujian (aturan 103).
- Waktu dan jatah detik di papan ruang dari `exam-format.ts`.
- Contoh soal per kelas dan Studio Choukai ada di `/exam?tab=samples`, alamatnya lewat `examSamplesHref()`.

## Dasbor bank soal yang live

Desain bergaya analitik diminta user 2026-12-27 17:36 WIB dan disetujui 17:48 WIB (`exam-stock.tsx`, `stock-chart.tsx`).

- Isinya: pilihan Semua dan setiap level, empat angka (soal, paket, simulasi penuh, soal grammar), pertumbuhan 30 hari, soal per level atau per
  kelas, dan "Baru masuk".
- Alurnya: soal atau materi terbit, masuk Question Bank, server memeriksa apakah bank soal berubah paling sering setiap 30 detik (`_mark`, ringan),
  dan menghitung ulang hanya bila berubah atau sudah 10 menit. Halaman yang sedang dilihat bertanya setiap 30 detik, jadi soal baru terlihat paling
  lama sekitar satu menit tanpa muat ulang. Sambungan putus = ditulis, angka terakhir tetap tampil dengan jamnya.
- Tanggal sebuah soal = sejak kapan siswa bisa membukanya: soal dari materi sejak materinya terbit, soal lain sejak dibuat. Soal yang sudah dihapus
  tidak ada di grafiknya, karena yang digambar adalah soal yang ada sekarang menurut tanggal masuknya. Harinya memakai WIB.
- "Baru masuk" hanya tambahan 7 hari terakhir, dan hilang bila tidak ada.
- Warna lima kelas sudah diperiksa untuk mata buta warna, jangan ditukar. Angkanya selalu tertulis di samping garisnya.

- Selalu dihitung server dari bank soal (`services/exam_stock.py`), dengan kumpulan soal yang sama dengan menu Atur ujianmu dan hanya soal yang
  terlihat oleh semua siswa. Tidak pernah diketik.
- Paket = sumber soal yang berisi paling sedikit 5 soal. Paket bisa berisi satu kelas saja, jadi dibedakan dari simulasi penuh.
- Simulasi penuh = berapa kali simulasi bisa disusun tanpa soal yang sama, ditentukan kelas yang soalnya paling sedikit. Soal buku tidak ikut (aturan 115).
- Akun official melihat jumlah soal setiap level di halaman itu juga, lalu mencentang level yang boleh dilihat pengunjung (Simpan lalu Tersimpan).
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

## Perubahan 2026-12-27 18:45 dan 18:47 WIB

Diminta user setelah melihat halamannya saat sudah masuk akun.

- **Analitik bank soal hanya untuk pengunjung.** Setelah masuk, dasbor itu dan semua bagian promosi (video, latihan, hasil contoh, papan 合格発表) tidak tampil. Isinya tinggal kartu ujian, lembar jawaban, dan tujuan. Tamu yang datang dari tautan ke satu ujian melihat kartunya dulu, lalu promosinya.
- **Akun official** memilih level untuk pengunjung di bagian kecil paling bawah, `/exam#analitik` (`StockSettings`). Belum ada yang dicentang = pengunjung belum melihat analitiknya.
- **Dasbornya setinggi separuh layar**: 451 px di layar 1440 x 900, sebelumnya sekitar 900 px.
- **Tampilan siswa diperkecil.** Tinggi di 1440 px: kartu ujian 892 menjadi 532, lembar jawaban 1667 menjadi 824, tujuan 738 menjadi 445. Judulnya 52 sampai 62 px menjadi 25 sampai 28 px. Tulisan isi tetap 14 sampai 16 px supaya terbaca, dan tombol pilihan di ponsel tetap 42 px.
- `e2e/exam-promo.mjs` menjaga batas tinggi itu.

## Perubahan 2026-12-27 19:33 WIB

User: "perbaiki design kapan hari ujianmu dan setiap jawaban punya jalan pulang, layout size jangan terlalu besar dan jangan berdempetan".

- **Lembar jawaban** menampilkan satu 問題 saja, dipilih lewat tombol bulat bernomor: kuning masih ada yang salah, hijau semuanya sudah pulang, putih tidak ada yang salah. Yang dibuka lebih dulu adalah 問題 yang masih punya jawaban salah. Kertas titik-titik, isian 1 sampai 4, dan nomor kuning lalu hijau tetap.
- **Jalan pulang** menjadi kartu di samping kertas: soalnya, jawaban siswa di samping yang benar, lalu garis sampai cap 合格.
- **Tujuan**: tanggal dan tiga masa belajar di kolom biru nila, satu minggu menjadi tujuh kartu hari yang terpisah.
- Tinggi di 1440 px: lembar jawaban dari 824 sampai 1000 menjadi sekitar 780, tujuan tetap sekitar 445.

## Perubahan 2026-12-27 19:43 WIB

User: "saya minta tanggal kapan ujian diposisikan di atas sekali sehingga menjadi pengingat, dan tanggalnya harus live dan diberi peringatan misalnya ayo belajar ujianmu tinggal 30 hari lagi. ganbaru ze!"

- **Pengingat hari ujian** (`exam-reminder.tsx`) ada di paling atas halaman siswa: sisa hari, kalimat penyemangat dengan 頑張るぜ！, tanggal dan jam hari ini yang berjalan, tanggal ujian, dan tombol "Ganti tanggal".
- Sisa harinya berganti sendiri tepat tengah malam menurut jam perangkat. Kalimatnya berbeda untuk hari ini, besok, sampai 7, 30, 90 hari, dan lebih lama. Warnanya biru nila, kuning mulai 30 hari, merah mulai 7 hari.
- Tanggalnya sekarang **tersimpan di akun** (`target_exam_date`, API pengaturan yang sudah ada), sebelumnya hilang begitu halaman ditutup. Lonceng dan My Learning memakai tanggal yang sama.
- Belum ada tanggal = ditanya, tidak ditebak. Jadwal di bawah (sekarang "Jadwal belajar sampai hari ujian") memakai tanggal yang sama, atau contoh yang ditandai.
- **Pengunjung juga melihatnya** di paling atas halaman promosi (user 19:51 WIB). Tanggalnya diingat di perangkat mereka, dan setelah masuk menjadi usulan yang tinggal disimpan ke akun. Tautannya menuju pendaftaran. Warnanya **selalu kuning**, juga saat tanggalnya belum diisi (user 20:01 WIB), hurufnya sama dengan milik siswa.
- Pengingat ini hanya tampil di halaman, belum mengirim email atau notifikasi ponsel.

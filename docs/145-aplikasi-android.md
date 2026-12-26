# 145. Aplikasi Android MANABI

Diminta user 2026-12-26 18:17 WIB, rancangan disetujui 18:27 WIB, papan kelas dipilih 18:52 WIB (J, papan stasiun hijau). Aturan tetapnya di `mobile/CLAUDE.md`.

React Native dengan Expo di folder `mobile/`. Paketnya `id.nexstudio.manabi`. Kode yang sama nanti bisa dipakai untuk iPhone.

## Isi versi 1.3

User menolak susunan versi 1.0 pada 20:32 WIB karena membingungkan dan tidak menampilkan Smart Classroom serta Smart Exam Room. Susunan baru disetujui 23:24 WIB dan dibuat bertahap.

| Layar | Isinya |
| --- | --- |
| Layar pertama | Kereta MANABI yang selalu bergerak, pita promosi berisi semua program, tombol Explore, kartu sapaan yang membuka chat Sensei |
| Beranda | Pelajaran berikutnya, Smart Exam Room, Flash Card, menulis huruf |
| Jelajahi | Semua kelas, persiapan ujian, dan fitur. Setiap program punya halaman penjelasan yang bisa dicoba |
| Classroom | Halaman depan kelas, roadmap, lalu ruang dengan Smartboard, Pembahasan, Latihan, Materi, Catatan, dan alat Kamus, Peserta, Tugas |
| Exam Room | Simulasi, Persiapan, Ujian kelas, dan Kuis dengan kartu 受験票, lalu daftar ujian yang belum selesai dan hasilnya |
| 私 Profil | Kehadiran, rapor, favorit, program, pengingat, unduhan, akun |
| Flash Card | Kanji dan kotoba, kartu baru, perlu diulang, atau favorit. Nilainya empat: Lupa, Sulit, Ingat, Mudah |

Reading (tahap 2) mengikuti Reading Master Class dan Artikel & Bacaan di web:

- Halaman Reading (`ui/reading.tsx`, `app/membaca`): bacaan berikutnya, kalimat panjang dengan gambar jembatan, lima kertas, berita, dan target 90 hari. Semuanya bisa dicoba tanpa akun.
- Kelas: langkah Bentuk berisi lima papan 読む, ことば, 指示語, 順番, 要点 (`lesson/boards.tsx`). Latihannya Soal JLPT, Soal JFT, Baca cepat, Kuis isi bacaan, dan Flash Card.
- Baca dan dengar (`app/baca`): hiragana, terjemahan 12 bahasa, ukuran huruf, layar penuh, kamus sekali tekan, dan audio reader yang tetap berbunyi saat layar mati. Suaranya mesin suara server yang sama dengan web, pilihannya perempuan atau laki-laki.
- Pahami bacaan (`app/paham`): penjelasan AI, latihan dari isi bacaan itu, dan daftar kata per paragraf.
- Furigana, terjemahan, dan penjelasan diminta sekali lalu disimpan di ponsel (`once`). Menit membaca, berita tersimpan, papan yang selesai, dan hasil Baca cepat hanya tercatat di ponsel, sama seperti di web yang hanya tercatat di perangkatnya.

Smart Exam Room (tahap 3) memakai API, format ujian, dan teks yang sama dengan web (`src/exam`, teksnya disalin `npm run content` ke `src/content/exam.json`):

- Atur lebih rinci (`app/atur`): asal soal, bentuk soal, jumlah, waktu, suara, bantuan membaca, dan kapan jawaban dibuka. Tombolnya hanya Simpan lalu Tersimpan.
- Ruang ujian (`app/ujian`): satu soal satu layar, bacaan dan soal bergantian, waktu per bagian dari server, lembar jawaban di kertas titik-titik krem. Chat Sensei tidak tampil. Suara simulasi hanya diputar sekali.
- Hasil (`app/hasil`, `app/analisis`): nomor yang salah membuka alasan singkatnya, soal lengkap, dan pelajarannya. Analisis Hasil Ujian ada di JLPT dan JFT.
- Persiapan (`app/persiapan`) dan Ruang Belajar (`app/belajar`): petunjuk bertahap, hiragana, dengar, terjemahan, kamus, lembar merah, tangga bantuan mendengar, bongkar soal, Tanya Sensei, dan catatan. Jawaban dengan bantuan tidak dihitung bisa sendiri.

Masih terbuka di web: Studio Choukai, ruang contoh dan alat akun official, tujuan ujian ke Study Planner, Kurikulum, Tsunagu, Analitik, Study Planner, serta favorit pola dan kalimat.

Video Sensei di aplikasi tampil di dalam bingkai, tidak berdiri di depan papan seperti di web, karena pemutar video Android tidak bisa menembuskan latarnya.

## Server

- `DELETE /users/me` menghapus akun sendiri setelah kata sandi akun atau kata sandi ID Siswa diisi. Data siswa ikut terhapus. Akun official ditolak karena memegang materi semua siswa.
- `GET /study/notes` bisa mengambil 500 catatan, supaya tanda selesai di jalur lengkap.

## Menjalankan

```
cd mobile
npm ci
npm run content   # menyalin isi pelajaran dari frontend/src
npm run check     # isi masih sama dengan web, dan tipe datanya benar
npm test
npx expo start
```

`EXPO_PUBLIC_API` mengganti alamat server untuk uji lokal.

## APK dan pengujian

Workflow `Aplikasi Android` berjalan di pull request yang mengubah `mobile/`:

- `apk` membuat `manabi-apk` untuk dipasang langsung di ponsel (Android 7 ke atas).
- `emulator` memasang aplikasi di Android 14 dan menjalankan `mobile/e2e/alur.yaml` dengan server dari repo ini.

Workflow ini tidak berjalan di `main`, karena `deploy/manabi-deploy.sh` menunggu semua pemeriksaan di `main`.

APK itu ditandatangani kunci debug. Untuk Google Play perlu kunci unggahan sendiri, dan APK percobaan harus dicopot dulu sebelum memasang versi Play.

## Belum diperiksa

- Suara (juga saat layar mati), mikrofon, dan pengingat di ponsel asli dengan berbagai merek.
- Isi Jepangnya mengikuti web, jadi yang belum diperiksa penutur asli di web juga belum diperiksa di sini.

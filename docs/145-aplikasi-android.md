# 145. Aplikasi Android MANABI

Diminta user 2026-12-26 18:17 WIB, rancangan disetujui 18:27 WIB, papan kelas dipilih 18:52 WIB (J, papan stasiun hijau). Aturan tetapnya di `mobile/CLAUDE.md`.

React Native dengan Expo di folder `mobile/`. Paketnya `id.nexstudio.manabi`. Kode yang sama nanti bisa dipakai untuk iPhone.

## Isi versi 1.1

User menolak susunan versi 1.0 pada 20:32 WIB karena membingungkan dan tidak menampilkan Smart Classroom serta Smart Exam Room. Susunan baru disetujui 23:24 WIB dan dibuat bertahap.

| Layar | Isinya |
| --- | --- |
| Layar pertama | Kereta MANABI yang selalu bergerak, pita promosi berisi semua program, tombol Explore, kartu sapaan yang membuka chat Sensei |
| Beranda | Pelajaran berikutnya, Smart Exam Room, Flash Card, menulis huruf |
| Jelajahi | Semua kelas, persiapan ujian, dan fitur. Setiap program punya halaman penjelasan yang bisa dicoba |
| Classroom | Halaman depan kelas, roadmap, lalu ruang dengan Smartboard, Pembahasan, Latihan, Materi, Catatan, dan alat Kamus, Peserta, Tugas |
| Exam Room | Penjelasan dan tautan ke web. Ruang ujiannya dikerjakan di tahap 3 |
| 私 Profil | Kehadiran, rapor, favorit, program, pengingat, unduhan, akun |
| Flash Card | Kanji dan kotoba, kartu baru, perlu diulang, atau favorit. Nilainya empat: Lupa, Sulit, Ingat, Mudah |

Masih terbuka di web: Artikel & Bacaan (tahap 2), ujian (tahap 3), Kurikulum, Tsunagu, Analitik, Study Planner, serta favorit pola dan kalimat.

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

- Suara, mikrofon, dan pengingat di ponsel asli dengan berbagai merek.
- Isi Jepangnya mengikuti web, jadi yang belum diperiksa penutur asli di web juga belum diperiksa di sini.

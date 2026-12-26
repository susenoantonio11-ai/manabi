# 144. Aplikasi Android MANABI

Diminta user 2026-12-26 18:17 WIB, rancangan disetujui 18:27 WIB, papan kelas dipilih 18:52 WIB (J, papan stasiun hijau). Aturan tetapnya di `mobile/CLAUDE.md`.

React Native dengan Expo di folder `mobile/`. Paketnya `id.nexstudio.manabi`. Kode yang sama nanti bisa dipakai untuk iPhone.

## Isi versi pertama

| Layar | Isinya |
| --- | --- |
| Pembuka, masuk, daftar, pilih program | Akun dan aturan yang sama dengan web |
| Hari ini | Pertemuan berikutnya, 10, 25, atau 45 menit, gambar mengikuti jam |
| Kelas | Enam kelas sebagai jalur kereta. Tanda selesai sama dengan web |
| Smart Classroom | めあて, 形, 場面, 練習, まとめ di papan stasiun hijau |
| Latihan | Kartu kata yang diulang berkala, dan menulis huruf dengan jari |
| Sensei | AI Tutor yang sama, menjawab dalam bahasa aplikasi, bisa bertanya dengan suara |
| Saya | Kehadiran, rapor, unduhan, pengingat, bahasa, keluar, hapus akun |

Smart Exam Room belum ada di versi ini.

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
- Isi Jepang tetap mengikuti web, jadi yang belum diperiksa penutur asli di web juga belum diperiksa di sini.

# 206. Backup terenkripsi ke luar VPS

Pada 29 Desember 2026 VPS sempat tidak bisa dibuka, dan semua backup otomatis hanya ada di VPS itu sendiri.
`deploy/manabi-offsite-backup.sh` mengirim salinan terenkripsi ke bucket di luar VPS setiap malam pukul 03.15 WIB.

## Yang dikirim

| Isi | Sumber |
|---|---|
| Database dan role (tanpa password role) | `pg_dump` dari `manabi-postgres` |
| Semua file user | volume `manabi_garage_data`, dengan snapshot metadata Garage yang utuh dan `garage.toml` |
| Env produksi | `/root/.manabi-prod`, supaya server baru bisa langsung jalan |

Semuanya dienkripsi dengan restic di VPS sebelum dikirim. Hanya bagian yang berubah yang dikirim. Disimpan 14 harian,
8 mingguan, dan 6 bulanan. Unggahan dibatasi 2.000 KiB per detik supaya situs tetap lancar. Tiap Minggu, isi bucket
diperiksa dan database dipulihkan ke container sementara tanpa jaringan.

## Menyetel, sekali saja

1. Buat bucket private (Cloudflare R2 atau Backblaze B2) dan kunci S3 yang hanya boleh baca dan tulis bucket itu.
2. Di terminal VPS: `manabi-offsite-backup.sh setup`, lalu ketik alamat, nama bucket, dan kuncinya.
3. Simpan kata sandi enkripsi yang tampil di pengelola kata sandi. Tanpa itu, backup tidak bisa dibuka bila VPS hilang.
4. Backup pertama: `systemctl start --no-block manabi-offsite-backup.service`. Ikuti dengan `journalctl -fu manabi-offsite-backup`.

Sebelum disetel, timer hanya mencatat "belum disetel" dan selesai.

## Memulihkan di server baru

1. Buat ulang `/etc/manabi-offsite.env` (chmod 600): `RESTIC_REPOSITORY=s3:<endpoint>/<bucket>/manabi`, `RESTIC_PASSWORD`,
   `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_DEFAULT_REGION=auto`.
2. `docker run --rm --env-file /etc/manabi-offsite.env -v /root/pulih:/pulih restic/restic:0.18.1 restore latest --target /pulih`
3. Database: buat Postgres kosong, jalankan `globals.sql`, lalu `pg_restore --no-owner` atas `backup/db/manabi.dump`.
4. File: dengan Garage mati, salin `garage-data` dan `garage-meta` ke volume baru. Berkas `db.lmdb` di folder
   terbaru `garage-meta/snapshots/` disalin menjadi `garage-meta/db.lmdb/data.mdb`, lalu nyalakan Garage versi yang sama.
   Beri `GARAGE_RPC_SECRET` dan `GARAGE_ADMIN_TOKEN` baru (`openssl rand -hex 32`): keduanya tidak ikut dibackup dan boleh
   berbeda dari server lama. Berkas `garage-marker` di `garage-data` wajib ikut, tanpa itu Garage menolak menyala.
5. Env dari `backup/env` dikembalikan ke `/root/.manabi-prod`, lalu jalankan deploy seperti docs/29.

Sudah diuji pada 29 Desember 2026 dari bucket R2: database pulih, dan semua file sama persis dengan produksi (3.648 objek,
tanpa blok rusak).

## Login SSH

Sejak 29 Desember 2026 login SSH hanya dengan kunci (`/etc/ssh/sshd_config.d/00-manabi-hardening.conf`). Bila kuncinya
hilang, masuk lewat konsol Awan, hapus file itu, lalu `systemctl reload ssh`.

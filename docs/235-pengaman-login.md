# Pengaman login

Diminta user 2027-01-01 10:42 WIB, sesudah audit keamanan: "pasang sekalian. kemudian berikan pertahanan keamanan terbaik untuk manabi".

## Centang "Saya bukan robot"

- Cloudflare Turnstile, gratis. Browser meminta tanda ke Cloudflare, tanda itu ikut dikirim bersama form, lalu server MANABI menanyakannya ke Cloudflare (`services/captcha.py`). Satu tanda hanya berlaku sekali.
- Site Key dan Secret Key diisi akun official di Setting > Centang "Saya bukan robot". Keduanya disimpan hanya bila centang percobaannya terbukti bekerja, jadi salah tempel tidak mengganggu login siswa.
- Kunci belum diisi = tidak ada centang dan login berjalan seperti biasa.
- Permintaan tanpa tanda (aplikasi Android, pemblokir iklan, Cloudflare sedang mati): 5 kali per jam per alamat internet.

## Batas per akun

10 kali salah dalam 15 menit, dihitung dari semua alamat internet dan dari kedua pintu (email dan ID Siswa). Alamat yang pernah berhasil masuk dalam 30 hari terakhir hanya dihitung salahnya sendiri, supaya orang lain tidak bisa mengunci pemilik akun. Batas lama 10 permintaan per menit per alamat tetap ada.

Percobaan ke akun yang tidak ada ikut dicatat (`auth.login_unknown`, `student.login_unknown`) TANPA email atau ID yang diketik, karena orang kadang mengetik kata sandinya di kolom itu. Jumlah login gagal 24 jam terakhir dan banyaknya alamat internet asalnya tampil di `/ruang-kendali` > Ruang mesin, baris Centang bukan robot.

## Kode kedua akun official

- Dipasang di `/ruang-kendali` > Akun > Kode kedua dari ponsel, dengan aplikasi authenticator apa pun (TOTP, RFC 6238).
- Delapan kode cadangan ditampilkan sekali. Satu kode hanya berlaku sekali, dan 5 kali salah menjeda 15 menit.
- Ponsel dan kode cadangan hilang: `docker exec manabi-backend-prod python -m scripts.set_role EMAIL --reset-2fa` di server.
- Aplikasi Android belum punya layar kode kedua: akun official yang memasangnya masuk lewat situs.

## Lupa kata sandi

- Butuh Email pengirim di Setting. Belum diisi = halaman menulis bahwa layanannya belum tersedia.
- Menulis email mengganti kata sandi akun, menulis ID Siswa mengganti kata sandi ID Siswa. Tautannya ke email akun, berlaku 30 menit, sekali pakai, paling banyak 3 per jam, dan semua perangkat keluar setelah kata sandinya diganti.

## Lainnya

Workflow `db-backup.yml` dihapus. Backup malam terenkripsi ke R2 (docs/29 dan `deploy/manabi-offsite-backup.sh`) tetap.

## Pengerasan server (1 Januari 2027)

- Backend dan migrasi memakai role Postgres `manabi_app` (bukan superuser, pemilik semua tabel dan sequence di `public`). Role `jlpt` tetap ada untuk backup dan pemeliharaan. Memasang ekstensi baru atau memutakhirkan `vector` harus lewat `jlpt`, tidak bisa lewat migrasi biasa.
- Redis memakai kata sandi. Konfigurasinya `redis.conf` di folder env server, hanya terbaca proses Redis. Alamat di env berbentuk `redis://default:KATASANDI@host/db`.
- `SECRETS_ENCRYPTION_KEY` terpasang di `backend.env`. Jangan kembalikan `backend.env` versi lama secara utuh: rahasia yang disimpan sesudah 1 Januari 2027 tidak akan terbaca.
- Folder dan berkas dump hanya terbaca root. Dump sebelum deploy dibuat dengan `umask 077`.
- Memulihkan ke server baru: buat role `manabi_app` dulu dan pasang kata sandinya sesuai `DATABASE_URL`, karena dump role tidak menyimpan kata sandi.
- Redis lama disimpan dalam keadaan mati dengan volume yang sama, jangan dinyalakan bersamaan dengan yang baru.

## Pustaka (1 Januari 2027)

`overrides` di `frontend/package.json` (zod untuk `@vercel/cli-config`) dan `mobile/package.json` (node-forge) menutup celah di dependensi tidak langsung. Hapus bila paket induknya sudah memakai versi aman. Yang sengaja belum ditutup: pillow (belum ada versi perbaikan, `ImageMath` tidak dipakai MANABI), serta `domutils`, `css-what`, dan `minimatch` di `mobile` (perbaikannya hanya di versi utama berikutnya, aplikasi hanya membaca gambar SVG bawaannya sendiri).

Dependabot menjalankan pekerjaannya sebagai GitHub Actions di commit `main`, dan bila gagal membuat pembaruan ikut tercatat merah. Karena itu skrip deploy hanya menunggu empat tes MANABI sendiri (`CI_CHECKS` di `deploy/manabi-deploy.sh`).

## Pemeriksaan

`tests/test_login_guard.py`, dan `e2e/login-guard.mjs` dengan `python -m scripts.e2e_login_guard` (Cloudflare dan email ditirukan).

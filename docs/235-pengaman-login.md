# Pengaman login

Diminta user 2027-01-01 10:42 WIB, sesudah audit keamanan: "pasang sekalian. kemudian berikan pertahanan keamanan terbaik untuk manabi".

## Centang "Saya bukan robot"

- Cloudflare Turnstile, gratis. Browser meminta tanda ke Cloudflare, tanda itu ikut dikirim bersama form, lalu server MANABI menanyakannya ke Cloudflare (`services/captcha.py`). Satu tanda hanya berlaku sekali.
- Site Key dan Secret Key diisi akun official di Setting > Centang "Saya bukan robot". Keduanya disimpan hanya bila centang percobaannya terbukti bekerja, jadi salah tempel tidak mengganggu login siswa.
- Kunci belum diisi = tidak ada centang dan login berjalan seperti biasa.
- Permintaan tanpa tanda (aplikasi Android, pemblokir iklan, Cloudflare sedang mati): 5 kali per jam per alamat internet.

## Batas per akun

10 kali salah dalam 15 menit, dihitung dari semua alamat internet dan dari kedua pintu (email dan ID Siswa). Alamat yang pernah berhasil masuk dalam 30 hari terakhir hanya dihitung salahnya sendiri, supaya orang lain tidak bisa mengunci pemilik akun. Batas lama 10 permintaan per menit per alamat tetap ada.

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

## Pemeriksaan

`tests/test_login_guard.py`, dan `e2e/login-guard.mjs` dengan `python -m scripts.e2e_login_guard` (Cloudflare dan email ditirukan).

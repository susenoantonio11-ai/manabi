# Ruang kendali akun official

Desain disetujui user 2026-12-28 07:21 WIB ("kerjakan"). Keputusan user 07:20 WIB: ruang kendali HANYA untuk akun official, siswa cukup My Learning.
Halaman: `/ruang-kendali`, dibuka dari foto profil > "Buka ruang kendali". Kanvas desain: https://claude.ai/artifact/QioGeZ76PaKtifnJXGYEWi.

## Isi

- **Papan jalur**: Materi, Soal, Video Sensei, Penjelasan dan コツ, Siswa, masing-masing empat perhentian. Titik merah berarti menunggu akun official. Titik yang
  diklik membuka isinya dan satu tombol ke halaman kerjanya. Tidak ada tombol setujui atau terbitkan di sini, jadi persetujuan tetap lewat halaman tinjauannya.
- **Sakelar situs**: perubahan dikumpulkan, lalu Simpan dan Tersimpan. Setiap sakelar memakai endpoint halamannya sendiri. Subtitle dan suara resmi menulis
  perkiraan biayanya sebelum disimpan. Yang gagal disimpan disebut namanya. "Buku kurikulum untuk semua orang" menggantikan "Siswa membaca buku kurikulum" di
  desain, karena siswa yang sudah masuk memang selalu bisa membacanya.
- **Ruang mesin**: pemakaian AI 7 hari, saldo HeyGen, AI Worker, suara server, email. Diperiksa saat halaman dibuka.
- **Siswa**: program, terakhir belajar, hari hadir bulan ini (aturannya sama dengan absensi, `my_learning.attended`), saringan, dan tautan ke absensinya
  (`/my-learning?siswa=ID#absensi`). Akun contoh (`is_demo`) dan akun official tidak dihitung.
- **Akun**: nama, email (meminta kata sandi), bahasa, ganti kata sandi, dan perangkat yang masuk.

## Lihat sebagai siswa

`POST /auth/view` memasang cookie `manabi_view`. Cookie itu hanya menurunkan hak: `deps.get_current_user` memperlakukan akun official sebagai siswa di permintaan itu
(`user.viewing`), peran di database tidak berubah, dan semua API admin menolak. Akun biasa yang memasang cookie itu tidak mendapat apa pun. Penandanya
(`view-bar.tsx`) tampil di semua halaman. Yang dikerjakan tetap tercatat di akun official, dan soal miliknya yang belum terbit masih bisa terlihat olehnya.

## Perangkat

Mengeluarkan perangkat menghapus baris token refresh, bukan menandainya dicabut: token dicabut yang dipakai lagi dianggap pencurian dan mengeluarkan semua perangkat.
Akses yang sudah terbuka di perangkat itu berhenti paling lama 15 menit kemudian. Ganti kata sandi mengeluarkan semua perangkat lain.

## API

`GET /admin/control-room`, `/switches`, `/machine`, `/students` (khusus admin, hanya membaca). `PATCH /auth/account`, `POST /auth/password`,
`GET` dan `DELETE /auth/devices`, `POST /auth/view`. Tidak ada migrasi.

Dijaga `backend/tests/test_control_room.py` dan `e2e/control-room.mjs` sampai 360 px (data uji: `python -m scripts.e2e_control_room`).

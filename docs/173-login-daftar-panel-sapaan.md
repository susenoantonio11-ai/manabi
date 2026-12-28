# 173. Login dan daftar akun: panel sapaan tujuh bahasa

Diminta user 2026-12-28 06:43 WIB: desain baru yang ringkas dan berkelas, tanpa banyak gambar atau animasi, profesional. Lalu huruf "Selamat datang"
diganti dan ditulis dalam banyak bahasa (07:04), posisinya di tengah (07:07), dan bergerak (07:08). Pilihan A "Serif tipis" disetujui 07:19 WIB.
ようこそ dibuat selalu di atas atas permintaan user 07:27 WIB.

## Isi

- Satu kartu 800 px. Kiri panel biru nila `#26325c`, kanan tab Masuk dan Daftar Akun Baru beserta formulirnya. Di ponsel panelnya di atas.
- ようこそ diam di atas. Di bawahnya sapaan enam bahasa lain berganti setiap 2,4 detik, mulai dari bahasa situs. Daftar di bawahnya menandai bahasa yang sedang tampil dengan kuning.
- Tombol jeda di pojok panel. Perangkat yang meminta gerakan dikurangi mendapat sapaan yang diam.
- Pembaca layar hanya mendengar satu judul, yaitu ようこそ.
- Katakana nama depan muncul di kanan label nama dan ditandai perkiraan.
- Petunjuk password Student ID muncul saat isian dimulai dengan `MNB`.

Alur masuk, API, dan tujuan tautan sama dengan sebelumnya.

## Huruf

Cormorant Garamond (Latin dan Vietnam) serta Noto Serif Thai, Khmer, dan Myanmar lewat `next/font/google`, semuanya berlisensi OFL. Sapaan selain
Indonesia, Jepang, dan Inggris belum diperiksa penutur aslinya.

## Berkas

`components/auth/student-auth-form.tsx`, `entrance.css`, `auth-page.tsx`, teks di `lib/enroll-i18n.ts`. Diuji `e2e/auth-form.mjs`.

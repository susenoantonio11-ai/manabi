# 42. Student Portal (rekonstruksi desain frontend, Desember 2026)

Spesifikasi: paket `MANABI_Student_Portal_Design_Package` dari antonio, disimpan utuh sebagai project
penyempurnaan di `docs/design/student-portal-package/` (master prompt, mockup, aset, contoh kode, checklist QA).

## Yang berubah
- **Shell aplikasi** (`components/layout/app-shell.tsx`): header putih ramping selebar layar. Kiri: lambang resmi
  MANABI (komponen `ManabiLogo`, tidak diubah) lalu tagline *Beyond Japanese, Beyond Boundaries.* (italic) dengan
  `日本語のその先へ、もっと広い世界へ。` di bawahnya. Kanan: Search (Ctrl/⌘ + K, mencari menu sesuai role),
  Notification (data nyata dari `GET /planner`), bahasa, tema, akun atau tombol Masuk/Daftar.
- **Sidebar bertingkat** (`lib/navigation.ts`): Dashboard, About MANABI, Program, Learning (Student Portal,
  Manabi Studio: Course, Vocabulary, Kanji, Grammar, Choukai), Academic (Assessment: Exam Class, Mock Exam Center;
  My Journey, Information, Question Bank, Library Studio), Tsunagu (Sensei, Students, マナビ 先生 + badge AI), Setting.
  Menu aktif = prefix route terpanjang.
- **Student Portal** `/student-portal` (`components/portal/student-portal.tsx`): panorama kampus Momiji
  (`public/portal/campus-momiji.webp`, potongan sidebar bawaan gambar dibuang), kartu Kelebihan MANABI dengan
  Manabi Sensei (robot berkimono, latar dibuat transparan) dan lima manfaat, kartu Login Student Portal
  (memakai `POST /auth/login` yang sama, validasi yang sama), atau sapaan bila sudah masuk, lalu tiga pintasan.
  Halaman ini bisa dibuka tanpa sesi (`OPEN_PATHS` di `proxy.ts`, status `anonymous` di `AuthProvider`).
- **Dashboard, About MANABI, Program** sementara dikosongkan: `/dashboard`, `/about-manabi`, `/program` dialihkan
  ke `/student-portal`. `/` dan login sukses juga ke Student Portal. Komponen Dashboard Momiji tetap disimpan.

## Pemetaan menu ke route yang ada
| Menu | Route |
|---|---|
| Course | `/practice` (Learning Center, juga `/cards`) |
| Vocabulary / Kanji | `/library/vocabulary`, `/library/kanji` |
| Grammar | `/grammar` |
| Choukai | `/practice/choukai` |
| Exam Class / Mock Exam Center | `/exam`, `/mock-exam` |
| My Journey | `/analytics` |
| Information | `/planner` (pengingat dan jadwal belajar) |
| Content Studio (admin), Question Bank (admin) | `/resources/content-studio`, `/resources/question-bank` |
| Library Studio | `/media` (Media Library) |
| マナビ 先生 | `/tutor` (AI Tutor, tetap memakai AI worker yang sama) |
| Sensei, Students (Tsunagu) | belum ada halaman, tampil "Segera" tanpa tautan |

## Catatan
- Content Studio tidak ada di master prompt, tetapi tetap dipertahankan untuk admin di grup Academic agar alur
  unggah dan AI worker (OCR, transkripsi) tetap bisa dipakai.
- Form login memakai email karena backend belum punya Student ID.
- Filosofi MANABI tidak ditampilkan di Student Portal (sesuai paket), nanti ditempatkan di halaman About MANABI.

## Fase 2: Complete Design Kit (2026-12-20)

Sumber: `~/Downloads/MANABI_Student_Portal_Complete_Design_Kit` (gambar acuan "Snowy MANABI Student Portal Panorama").

- ~~Lambang baru (daun maple merah dengan 学び + karangan gandum emas)~~ dibatalkan 2026-12-20: lambang lama (kotak merah, daun putih, 学び, `public/brand/manabi-mark.svg`) kembali dipakai di sidebar, login, favicon, ikon PWA, og-image. Lihat bagian Sidebar Refresh.
- Sidebar setinggi layar dengan blok merek merah di atas; header berisi tagline, kolom cari berbentuk pill (⌘K), lonceng, bahasa (ikon globe), akun atau tombol Masuk.
- Pilihan tema dipindah ke menu akun.
- Banner kampus musim dingin (`public/portal/campus-winter.webp`) hanya di /student-portal.
- Portal: hero Manabi Sensei, kartu login, 3 pintasan (Manabi Studio, Assessment, Tsunagu), Pengumuman (data asli dari katalog materi) dan Jadwal (data asli dari /planner).

## Fase 3: Login Student Portal dengan Student ID (2026-12-20)

Login Student Portal BERBEDA dari login akun MANABI (keputusan user: password khusus portal).

- Akun MANABI saja tidak cukup. Tanpa login Student Portal, tiga jalur (Manabi Studio, Academic, Tsunagu) terkunci: frontend menampilkan "Login Student Portal dulu" dan backend menolak API-nya dengan 403 `student_login_required`. Admin selalu lolos. Darurat: env `STUDENT_PORTAL_GATE=false`.
- Daftar Student ID (`POST /api/v1/student-portal/enroll`, butuh sesi akun): nama lengkap, target JLPT, password portal (min 8, huruf + angka). Student ID dibuat otomatis, format `MNB-YY-NNNNN` dari sequence Postgres. Satu akun satu Student ID.
- Login portal (`POST /student-portal/login`): Student ID + password portal. Sekaligus membuka sesi akun pemiliknya, jadi tamu bisa langsung login dengan Student ID. Cookie httpOnly `manabi_student` (JWT tipe student, terikat user_id + student_id).
- `GET /student-portal/me` → enrolled, signed_in, access, student. `POST /student-portal/logout` keluar portal saja. Logout akun ikut menutup sesi portal.
- Kartu kanan portal: Login Student Portal → (Daftar Student ID → Student ID baru ditampilkan) → Welcome Student (nama, Student ID, target, keluar portal).
- Tabel baru `student_accounts` (migrasi d4f6a8b0c2e3, hanya menambah). Lupa password portal: sementara lewat admin.

## Fase 4: Student ID dikirim ke email (2026-12-20)

- Setelah daftar, Student ID dikirim otomatis ke email akun siswa (background task, pendaftaran tidak menunggu server email). Password portal tidak pernah dikirim. Kartu sukses menampilkan alamat tujuan yang disamarkan. Welcome Student punya tombol "Kirim Student ID ke email saya" (`POST /student-portal/send-id-email`, 3/jam).
- Email pengirim diatur admin di Setting, kartu "Email pengirim (admin)": server SMTP, port, keamanan (SSL 465 / STARTTLS 587), username, password, alamat dan nama pengirim. Disimpan terenkripsi di `app_secrets` (`mail.smtp_config`, `mail.smtp_password`), password tidak pernah dikembalikan. Tombol kirim email uji ke akun admin. API: `GET/PUT/DELETE /admin/mail`, `POST /admin/mail/test`. Cadangan env: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURITY`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL`, `SMTP_FROM_NAME`.
- Bila email pengirim belum diatur, pendaftaran tetap jalan dan Student ID hanya tampil di layar.
- Hasil kirim tercatat di audit log (`student.id_email_sent` / `student.id_email_failed`).

## Sidebar Refresh (2026-12-20)

Sumber: `~/Downloads/MANABI_Sidebar_Refresh`, disalin ke `docs/design/sidebar-refresh`.

- Lambang lama kembali (antonio tidak setuju lambang daun + padi emas). `manabi-emblem.webp/png` dihapus, favicon, ikon PWA, apple-touch dan og-image dikembalikan ke versi sebelum PR 109, `favicon.svg` dipasang lagi di head dan manifest.
- Sidebar putih 260px: header lambang | garis | "Manabi", tanpa blok merah dan tanpa ornamen daun di bawah.
- Item tanpa ikon, teks hitam. Item aktif: garis kiri merah 4px + latar merah sangat lembut, teks tetap hitam (aturan semua teks hitam).
- Learning, Academic, Tsunagu menjadi judul seksi (tidak dilipat). Manabi Studio dan Assessment tetap bisa dilipat, grup yang memuat halaman aktif terbuka otomatis.
- Membaca (読解) dipindah ke paling bawah Manabi Studio, route yang sudah ada `/practice/reading`. Label EN/ID menampilkan 読解 kecil di sebelahnya.
- Route, deteksi aktif, role admin (Content Studio, Question Bank) dan label multibahasa tidak berubah.
- Lanjutan 2026-12-20: lockup brand di sidebar saja = lambang | garis | MANABI (serif kapital, jarak huruf lebar), lalu tagline Inggris kecil dan baris Jepang lebih kecil. Header atas tidak diubah. Judul seksi kecil kapital abu gelap, hover dan fokus halus, header sidebar menempel saat menu digulir, isi halaman masuk dengan fade pendek (mati bila prefers-reduced-motion).

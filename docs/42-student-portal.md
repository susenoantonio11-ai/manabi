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

- Lambang baru (daun maple merah dengan 学び + karangan gandum emas) dipakai di semua tempat: `public/brand/manabi-emblem.webp`, favicon, ikon PWA, og-image.
- Sidebar setinggi layar dengan blok merek merah di atas; header berisi tagline, kolom cari berbentuk pill (⌘K), lonceng, bahasa (ikon globe), akun atau tombol Masuk.
- Pilihan tema dipindah ke menu akun.
- Banner kampus musim dingin (`public/portal/campus-winter.webp`) hanya di /student-portal.
- Portal: hero Manabi Sensei, kartu login, 3 pintasan (Manabi Studio, Assessment, Tsunagu), Pengumuman (data asli dari katalog materi) dan Jadwal (data asli dari /planner).

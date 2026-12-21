# 57. Login Siswa baru + Pilih Program Belajar + Enrollment

Permintaan antonio 2026-12-21: halaman login lama dihapus seluruhnya, lalu sistem diintegrasikan dengan alur
dan desain baru dari paket `MANABI_Program_Selection_Integration_Package` (salinan di
`docs/design/program-selection/`: prompt, catatan, mockup, gambar acuan panel login, diagram alur).
Tujuan proyek: aplikasi kursus bahasa Jepang online yang berkualitas.

Keputusan user (kartu keputusan 2026-12-21 09:09 UTC): **"Aktif langsung (tanpa biaya dulu)"**. Belum ada data
harga maupun payment gateway resmi, jadi enrollment program langsung aktif dan Student ID terbit. Tidak ada
harga yang dikarang.

## Alur (diagram user)
Pilih Program -> Lihat Detail -> Pilih Paket/Durasi (bila ada) -> Harga & Fasilitas -> Lengkapi Data Siswa ->
Konfirmasi Pendaftaran -> berbayar?
- Tidak: Aktivasi Enrollment -> Generate Student ID (bila belum ada) -> Dashboard/Student Portal.
- Ya: status `payment_pending` (Menunggu Pembayaran). Aktivasi hanya lewat verifikasi server-to-server
  provider pembayaran resmi, yang belum ada. Tidak ada jalur browser untuk mengaktifkan.

## Halaman
- `/login`, `/register` (`app/(auth)`, `components/auth/student-auth-form.tsx`, `auth-chrome.tsx`):
  kartu tab Login Siswa / Daftar Siswa Baru, tiga langkah di kiri (HP: kartu dulu). Field "Email / ID Siswa":
  email -> `POST /auth/login`, ID Siswa (MNB-...) -> `POST /student-portal/login` (password Student ID).
  Setelah daftar -> `/program`. Setelah login email tanpa enrollment aktif -> `/program`.
  Dihapus: panorama 70/30, ornamen panel (`public/auth/login-panel-*.webp`, `manabi-login-momiji.webp`),
  `auth-form.tsx`, `Proverb`, blok CSS "Login MANABI 70/30".
- `/program` (`components/program/program-selection.tsx`, gaya `components/program/enroll.css`): publik
  (proxy OPEN_PATHS + OPEN_APP_PATHS), stepper 4 langkah, filter Semua/Persiapan Ujian/Keterampilan
  Bahasa/Khusus & Profesional, kartu (gambar program milik user dari landing, utuh), dialog detail, panel
  Alur Pendaftaran + Butuh Bantuan (di HP pindah ke bawah). Pengunjung tanpa akun yang menekan Pilih Program
  diarahkan ke `/register?next=/program?pick=<slug>`.
- Student Portal: form "Daftar Student ID" dihapus. Tombolnya membuka `/program`. Gerbang fitur
  (`StudentGateNotice`) membedakan "login Student ID dulu" dan "pilih program dulu".
- Teks id/en/ja: `lib/enroll-i18n.ts`, nama/cakupan program: `lib/programs.ts` (nama ujian memakai
  `COURSE_LABEL_*`, rule 24). "Paket Lengkap MANABI" tidak tampil karena belum ada bundling resmi.

## Backend
- Tabel `program_packages` (paket resmi per program: nama, durasi, harga IDR, fasilitas; kosong = tanpa biaya)
  dan `enrollments` (status `pending|payment_pending|active|expired|cancelled`, salinan harga, activated_at,
  expires_at, cancelled_at). Indeks unik parsial: satu enrollment berjalan per akun per program (idempoten,
  klik ganda/retry mengembalikan enrollment yang sama). Migrasi `f6b8d0e2a4c5` juga memberi setiap Student ID
  lama satu enrollment aktif program `jlpt` (level = target_level) agar siswa lama tidak kehilangan akses.
- Program yang ada: `jlpt`, `daily`, `jft`, `business`, `kanji` (`services/enrollment.py`, PROGRAMS).
- Endpoint: `GET /programs` (publik), `GET /programs/enrollments`, `POST /programs/enroll`,
  `POST /programs/enrollments/{id}/cancel` (hanya yang belum aktif). Identitas selalu dari sesi; field
  `user_id`/`status` kiriman browser diabaikan. Audit: `enrollment.create|cancel|expired`, `student.enroll`.
- Student ID hanya terbit lewat enrollment aktif pertama (satu akun satu Student ID permanen). `POST
  /student-portal/enroll` dihapus.
- Gerbang fitur belajar (`require_student`): login Student ID **dan** enrollment aktif yang belum kedaluwarsa,
  selain itu 403 `student_login_required` / `enrollment_required`. Admin tetap lolos,
  `STUDENT_PORTAL_GATE=false` tetap jadi saklar darurat.
- Tes: `tests/test_programs.py` (katalog publik, akun tanpa enrollment, multi-enrollment, Student ID unik,
  paket berbayar -> payment_pending, expired, pembatalan, akses langsung API).

## Belum ada (perlu keputusan/ data resmi)
- Harga, durasi, fasilitas resmi dan halaman admin untuk mengisi `program_packages`.
- Payment gateway resmi + callback terverifikasi untuk mengaktifkan `payment_pending`.
- Hak akses per program (entitlement per modul). Saat ini satu enrollment aktif membuka semua fitur belajar.
- Reset password lewat email.

## Rollback
`alembic downgrade e5a7c9d1f3b4` menghapus tabel enrollment/paket, lalu revert commit frontend dan backend
(gerbang kembali hanya memeriksa login Student ID).

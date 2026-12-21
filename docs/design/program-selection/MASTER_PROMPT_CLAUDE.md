# MASTER PROMPT — MANABI Program Selection & Enrollment

Bertindak sebagai Senior Product Engineer dan UX/UI Engineer untuk MANABI. Implementasikan pemilihan program dan pendaftaran siswa pada repository yang sudah ada. Ini integrasi, bukan membuat aplikasi baru.

## Wajib sebelum coding
- Audit branch, framework, package manager, routes, design system, assets, auth, roles, API, database, migrations, tests, deployment.
- Laporkan temuan dan rencana file yang akan diubah sebelum implementasi.
- Jangan mengasumsikan struktur repository.
- Jangan menghapus atau merusak backend, AI Worker, audio/video extraction, transcription, segmentation, Media Library, Question Bank, API, storage, atau fitur berjalan.
- Jangan mengubah production data, secrets, DNS, atau deploy tanpa persetujuan eksplisit.
- Pertahankan sistem autentikasi dan session yang ada; jangan membuat auth paralel.

## Konsep produk
1. Landing page dan katalog program dapat diakses publik tanpa login.
2. Pengguna boleh membuat akun dan login tanpa langsung membeli program.
3. Akun tanpa enrollment aktif hanya memperoleh akses akun dasar, katalog, dan pendaftaran; bukan akses penuh fitur siswa.
4. Pengguna memilih program, membaca detail, memilih paket/durasi bila tersedia, melihat harga/fasilitas/ketentuan dari data resmi, lalu mengonfirmasi.
5. Jika berbayar, enrollment baru aktif setelah pembayaran diverifikasi server-side melalui provider resmi yang sudah ada.
6. Setelah enrollment sah aktif, backend menerbitkan Student ID.
7. Satu akun memiliki satu Student ID permanen; satu akun dapat mempunyai beberapa enrollment.
8. Student ID tidak boleh dibuat hanya karena akun dibuat.
9. Hak akses fitur diperiksa berdasarkan role, enrollment aktif, entitlement paket, dan masa aktif.

## Katalog
Tampilkan hanya produk yang benar-benar tersedia dari data/backend:
- JLPT Mastery Series (N5–N1)
- Japanese for Daily Life
- JFT Mastery Series
- Business Japanese
- Kanji Master Class
- Paket Lengkap MANABI hanya jika bundling resmi tersedia.
Jangan mengarang harga, durasi, fasilitas, atau ketersediaan.

## UI
Buat halaman “Pilih Program Belajar” dengan progress: Pilih Program → Lengkapi Data → Konfirmasi → Selesai.
Sediakan filter Semua Program, Persiapan Ujian, Keterampilan Bahasa, Khusus & Profesional.
Setiap kartu: artwork, nama, deskripsi, cakupan/level bila relevan, Lihat Detail, Pilih Program.
Sediakan panel alur pendaftaran dan bantuan MANABI; pada mobile pindahkan ke bawah.
Gunakan warna putih/ivory, navy, aksen merah Momiji, ornamen minimal, whitespace cukup, tidak terlalu bright, tidak berlebihan gradient.
Bangun UI dari komponen HTML/CSS/framework, jangan menampilkan screenshot sebagai keseluruhan halaman.
Pastikan responsif, accessible, memiliki loading/error/empty states dan cegah double submit.

## Backend dan keamanan
- Validasi identitas dari session/token, jangan percaya user_id dari browser.
- Student ID dibuat server-side secara atomik, unik, dan idempotent.
- Retry tidak boleh membuat enrollment atau Student ID ganda.
- Payment callback harus diverifikasi server-to-server.
- Audit trail untuk aktivasi dan perubahan status.
- Otorisasi harus ditegakkan di backend/API, bukan hanya menyembunyikan tombol.
- Jangan menyimpan data kartu pembayaran.
- Gunakan schema dan enum yang ada; jika perlu migration, ajukan rencana dan review terlebih dahulu.

## Status enrollment
Gunakan status yang sesuai model saat ini. Jika belum ada, usulkan: draft, pending, payment_pending, active, expired, cancelled. Jangan membuat status duplikat/tumpang tindih.

## Pengujian
Uji katalog publik, akun tanpa enrollment, multi-enrollment, Student ID unik/permanen, pembayaran pending/verified jika berlaku, enrollment expired/cancelled, role access, direct API access, serta regresi fitur lama. Jalankan lint/build/test yang relevan dan laporkan hasil aktual.

## Fase kerja
1. Audit dan laporan.
2. Rencana implementasi dan risiko.
3. Implementasi bertahap dengan perubahan minimal.
4. Test, lint, build dan verifikasi.
5. Handover berisi file berubah, endpoint, model status, dan rollback.
Jangan deploy produksi tanpa approval. Jika prompt bertentangan dengan kondisi repository, hentikan perubahan berisiko dan minta keputusan.

# 56. Landing page publik ("/")

Permintaan user 2026-12-21 (paket `~/Downloads/MANABI_LandingPage_Complete_Package`, gambar acuan
"Serene Autumn Garden Retreat" + mockup desktop/mobile). Hanya frontend: backend, AI worker, dan fitur backend tidak disentuh.

## Route
- `/` merender `LandingPage` (`frontend/src/components/landing/`) untuk pengunjung TANPA cookie sesi.
- Pengunjung dengan sesi (`jlpt_session`) tetap dialihkan ke `/student-portal` oleh `src/proxy.ts`.
- `/login`, `/register`, dan redirect `next` setelah login tidak berubah.

## Aturan
- Pemandangan utama `public/landing/autumn-garden-retreat-{720,1086,1600,2172}.webp` (asli 2172x724) tampil UTUH:
  `width:100%; height:auto`, srcset dari ukuran asli ke bawah, maksimum 2172 px (tidak pernah diperbesar, tidak di-crop).
  Layar >= 1200 px: teks di kiri di atas kabut putih; layar lebih kecil: gambar di atas, teks di bawah.
- Identitas lama yang dipertahankan hanya lambang (`ManabiLogo`/`manabi-mark.svg`) dan tagline.
- マナビ先生 = ikon resmi `MANABI_SENSEI.full` (tidak digambar ulang) + name tag vektor (`sensei-name-tag.tsx`),
  tali lewat di belakang buku (clip-path). Lebar maksimum 154 px (setengah piksel asli).
- Aset ilustrasi paket (04_ASSETS) adalah placeholder dengan font rusak, video demo 05_VIDEO juga: TIDAK dipakai.
  Kartu program memakai tipografi Jepang + daun momiji vektor orisinal (`maple-leaf.ts`).
- Simulasi ujian = ilustrasi antarmuka HTML dengan contoh soal buatan MANABI, berlabel jelas "bukan soal resmi".
- Testimoni: belum ada ulasan terverifikasi, jadi tampil keadaan kosong yang jujur (tidak ada nama/bintang palsu).
- Tidak ada data personal (Lanjutkan Belajar, progres, jadwal) dan tidak ada angka klaim.
- Nama program JLPT/JFT memakai `COURSE_LABEL_*` (rule 24). Semua teks hitam (rule 1), momiji saja (rule 8).

## Revisi 2 (user 2026-12-21): desain mengikuti mockup 100%

- Mockup user ("MANABI Japanese Learning Platform Showcase" dan "MANABI Autumn Japanese Learning UI") sekarang acuan utama, kecuali lambang (tetap `manabi-mark.svg`) dan foto pemandangan (tetap "Serene Autumn Garden Retreat").
- Gambar kartu berasal dari user (10 gambar): `public/landing/{kanji,grammar,vocabulary,reading,choukai,jlpt,jft,daily-japanese,business-japanese,tim-sensei}-{640,960,full}.webp`, utuh tanpa crop (`object-fit: contain`), srcset, tidak diperbesar.
- Program Unggulan: JLPT, Japanese for Daily Life, JFT, Business Japanese, Kanji Master Class (link ke rute nyata yang paling dekat).
- Testimoni tampil sesuai mockup tetapi diberi label "Contoh" dan subjudul menyatakan itu contoh tampilan, bukan ulasan asli.
- Menu header di `landing-menu.ts` (bukan di file "use client", karena dipakai server component).
- Aturan tetap: teks hitam (judul merah di mockup dibuat hitam), nama program lewat `COURSE_LABEL_*`, ikon media sosial bukan tautan sampai akun resmi ada, halaman yang belum ada tampil sebagai teks biasa.

## Revisi 3 (user 2026-12-21): language switcher di landing

- Semua teks landing ada di `components/landing/landing-i18n.ts` (id, en, ja) dan dibaca lewat `useLandingText()` dari provider bahasa global (`AuthI18nProvider`, localStorage `manabi.locale`), jadi pilihan bahasa sama dengan login, register, dan seluruh aplikasi.
- Pemilih bahasa ada di header (ID/EN/JA) dan footer. Landing memakai default `id` bila pengunjung belum pernah memilih (prop `defaultLocale`); saat klik Masuk/Daftar/Mulai Belajar, bahasa aktif disimpan supaya halaman berikutnya sama.
- Nama program: `COURSE_LABEL_*` untuk id/en, `COURSE_LABEL_*_JA` untuk ja (rule 24).

## Revisi 4 (user 2026-12-21)

- Kartu CTA diganti banner user "Autumn Journey Through Japan" (`public/landing/autumn-journey-{1085,1600,2170}.webp`), utuh tanpa crop, maksimal 1085 px, seluruh banner menaut ke /register. Di HP pesan dan tombolnya ditampilkan lagi di bawah banner karena teks di gambar terlalu kecil.
- Foto hero kini di dalam garis konten: tepi kanan sejajar kartu di bawahnya, lebar 64% konten.
- Tombol utama: "Mulai Perjalanan Belajar" / "Start Your Learning Journey" / 学びの旅を始める.
- Dekorasi footer (gunung, torii, pagoda, pohon) dihapus; footer putih bersih dengan garis tipis.

## Revisi 5 (user 2026-12-21): header akun

- `/` sekarang terbuka untuk semua; yang sudah login melihat landing dengan kontrol akun (`landing-account.tsx`).
- My Learning: badge = jumlah enrollment aktif (`GET /programs/enrollments`), dropdown berisi program aktif dan masa aktif. Pengunjung: tombol ke login.
- Ikon Analitik Belajar (`/analytics`) dan Keranjang Program (`/program`, badge = enrollment `payment_pending`).
- Menu profil: nama, email, status Siswa Aktif, ID Siswa + salin; Akun Saya, Program & Pembayaran, Pengaturan (Bahasa berfungsi), Keluar. Item tanpa halaman (Notifikasi, Pesan, Riwayat Pembayaran, Invoice, Bantuan) ditandai "Segera", tanpa angka palsu.
- About MANABI tidak ada di header (user). Menu "Komunitas" bernama Tsunagu (JA つなぐ), sama dengan bagian sidebar.

## Revisi 6 (user 2026-12-21): Student Portal lama dihapus, beranda = landing

- Setelah login (email atau ID Siswa) dan setelah aktivasi program, user tetap di `/` (landing). Tanpa enrollment aktif: `/program`.
- Student Portal lama dihapus (`components/portal/student-portal.tsx`). `/student-portal` (dan sub-path), `/dashboard`, `/about-manabi` dialihkan ke `/` oleh proxy/halaman. PWA `start_url` = `/`. Logo, breadcrumb, dan tautan "Beranda" hub mengarah ke `/`. Sidebar: item Student Portal dihapus, Dashboard menuju `/`.
- Login ID Siswa (pengganti kartu login portal lama): `/login?student=1&next=...` (`lib/student-login.ts`). Proxy tetap membuka `/login` untuk akun yang sudah masuk bila `student=1`. Gerbang fitur belajar (`StudentGateNotice`) menautkan ke sana. Aturan Student ID + enrollment aktif tidak berubah (backend `require_student`).
- Header: menu Materi dihapus, isinya (Course, Introduce, Persiapan & Simulasi Ujian JLPT/JFT, Kanji Library, Grammar Library) pindah ke menu Program. Ruang yang tersisa dipakai kolom pencarian memanjang (15rem, 14rem di bawah 1500px, 12rem di bawah 1100px, ikon saja di 900px ke bawah, disembunyikan di HP).
- Ornamen ranting dan daun momiji dihapus dari landing (user: aplikasi profesional).
- Menu profil: My Learning menuju program aktif (`PROGRAM_HREF`), ID Siswa menuju login ID Siswa.
- Warna dasar landing: krem (bawaan) atau putih. Hanya akun official (role admin) yang bisa mengubah, dari menu profil > Akun Official. Disimpan di tabel baru `site_settings` (migrasi `a7c9e1f3b5d6`, hanya menambah tabel), GET `/site/landing-theme` publik, PUT `/admin/site/landing-theme` khusus admin (403 untuk selain admin). Berlaku untuk semua pengunjung.

## Revisi 7 (user 2026-12-21): hero dan tombol mengikuti status login

- Data akun diambil sekali lewat `LandingAccountProvider` (`landing-account.tsx`) dan dipakai header, hero, dan CTA.
- "Mulai Perjalanan Belajar" (hero, banner CTA, tombol CTA di HP): tamu -> `/register`; sudah login tanpa program aktif -> `/program`; punya program aktif -> halaman program aktif pertama (`journeyHref()`, `PROGRAM_HREF`). Sebelumnya tombol tetap ke `/register` walau sudah login.
- Hero untuk user yang sudah login (`welcome-back.tsx`): sapaan sesuai jam lokal browser (04:00-10:59 おはようございます, 11:00-17:59 こんにちは, selain itu こんばんは), lalu 「ようこそ、[nama] 様。」, 「MANABI へお帰りなさいませ！」, dan 「共に歩み、さらなる高みと成功を目指してまいりましょう。」. Selalu bahasa Jepang (lang="ja"), tidak ikut language switcher (permintaan user). Teks "Welcome to MANABI" untuk tamu tetap diterjemahkan. Logout = kembali ke teks tamu.

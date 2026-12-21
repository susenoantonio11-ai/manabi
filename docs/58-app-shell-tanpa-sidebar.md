# 58. App shell tanpa sidebar, header landing di semua halaman (user 2026-12-21)

Permintaan antonio (2026-12-21 19:50 WIB): halaman belajar masih desain lama dengan sidebar. Sidebar dihapus supaya
halaman kelas lebih luas, header landing tampil di semua halaman, panel kanan 4 fitur + Learning Progress di halaman kelas,
banner sekolah diperkecil dan hanya di halaman dengan dua jalur.

## Yang berubah (tahap 1)
- `components/layout/app-shell.tsx`: tanpa sidebar dan tanpa header lama. Header = `LandingNav` (dari landing page) dalam
  pembungkus `.lp.lp-chrome` yang lengket di atas. Konten selebar 87rem, rata dengan baris header (90rem dengan padding 1.5rem).
- Menu header: Program (course, kelas, modul, library), Fitur (Simulasi Ujian, Kelas Ujian `/exam`, Study Planner, Analitik,
  Bank Soal, マナビ先生, Media Library). Tautan Beranda/Simulasi/Tsunagu memakai path absolut (`/#simulasi`). Menu aktif
  mengikuti halaman (tautan paling spesifik).
- Menu profil: Pengaturan seperti sebelumnya; akun admin mendapat bagian "Alat Admin" (Content Studio, Question Bank).
- REVISI 2026-12-21 21:56 WIB (user): gambar sekolah dan nama Manabi Japanese School DIHAPUS dari semua halaman karena hasil potongannya buruk. Semua halaman memakai judul polos (`SCENERY_PATHS` kosong). Baris di bawah ini hanya riwayat.
- Banner: `SceneBanner` hanya bergambar di `/kanji`, `/grammar`, `/practice/choukai`, `/practice/reading`. Tinggi 12rem
  (10.5rem di bawah 1100px), gambar `auto 100%` dari kanan sehingga yang terlihat gedung sekolah + batu 学び日本語学校, tidak
  dipotong atas-bawah. Halaman lain `plain` (judul polos tanpa gambar).
- Breadcrumb "Student Portal" diganti "Beranda/Home/ホーム".
- Halaman kelas yang memakai `ClassShell` (Kanji Learning, Grammar Learning/Practice, Choukai Learning/Practice, Dokkai,
  Introduce, JFT, Add Material) sudah punya Learning Progress kanan atas dan 4 alat kanan (Peserta, Chat, Materi, Tugas).

## Belum (tahap berikutnya)
- Halaman kerja yang belum memakai ClassShell: sesi latihan `/practice/session/[id]`, `/practice/choukai/[id]/learn`,
  `/course/jlpt/choukai`, `/cards/study`, `/mock-exam/session/[id]`.
- Komponen lama `sidebar-nav.tsx`, `brand.tsx`, `header-search.tsx`, `notification-bell.tsx`, `user-menu.tsx` tidak dipakai lagi
  (dibiarkan sementara). Lonceng notifikasi dan pilihan tema gelap dari header lama belum ada di header baru.

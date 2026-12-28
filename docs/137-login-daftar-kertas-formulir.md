# 137. Login dan daftar akun: kertas formulir Jepang

> Tampilan ini sudah diganti sejak 2026-12-28, lihat [173](173-login-daftar-panel-sapaan.md).

Diminta user 2026-12-26: login siswa dan tempat mendaftar akun memakai filosofi desain MANABI yang sekarang. Konsep pertama (rak sepatu 下駄箱) ditolak 12.13 WIB. User memilih "A. Kertas formulir Jepang" 12.25 WIB, lalu meminta 一 二 三 ditulis di atas kertas titik-titik berbentuk bulat (12.30 WIB).

## Batasnya
Hanya desain yang berubah (user: "designnya aja yang diubah bukan backend dan tautannya"). API, alur masuk, `next`, `?student=1`, dan tujuan setelah masuk tetap. Tombol "Daftar sebagai Siswa Baru", "Sudah punya akun", dan "Kembali ke beranda" digantikan tab di atas kertas dan header, tujuannya sama.

## Halaman
- `/login` = 出席票 (kartu hadir) dengan cap 出席, `/register` = 受講申込書 (formulir pendaftaran) dengan cap 受付. Tanggal di kertas = tanggal hari ini.
- Kiri judul dan tiga langkah (buat akun, pilih program, terima ID Siswa), kanan kertasnya. Mulai 900 px ke bawah menjadi satu kolom, langkahnya di bawah kertas.
- フリガナ terisi sendiri dari nama depan (`nameToKana`), selalu ditulis sebagai perkiraan, dan tidak dikirim ke server.
- Header, footer, dan tombol chat Sensei sama dengan beranda. Teks tiga bahasa di `lib/enroll-i18n.ts`.

## Berkas
`components/auth/auth-page.tsx` (kerangka), `student-auth-form.tsx` (kertas), `entrance.css` (gaya, kertasnya satu sumber di `--gk-paper`). `auth-chrome.tsx` lama dihapus.

## Penjaga
`e2e/auth-form.mjs`: 1440, 1024, 390, dan 360 px dalam tiga bahasa, daftar, login, dan password salah.

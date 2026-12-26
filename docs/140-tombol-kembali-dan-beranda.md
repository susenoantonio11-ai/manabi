# 140. Tombol Kembali di setiap halaman dan menu Beranda di header

Diminta user 2026-12-26 14:59 WIB: "harus ada tombol back di setiap halaman, formatnya ikuti design yang sudah ada", dan menu Home di sebelah kiri tombol Jelajahi.

## Tombol Kembali
- Bentuknya satu: `ClassBackButton` (`components/layout/page-back.tsx`), sama dengan yang sudah ada di Kanji Master Class. Tautan kembali lama dengan bentuk lain dihapus.
- Halaman yang belum memasangnya sendiri mendapat tombol dan jalur halaman dari `PageBack`, dipasang sekali di `app-shell.tsx`. Daftarnya di `PLACES`.
- Halaman baru wajib memilih salah satu: memasang `ClassBackButton` sendiri, atau menambah satu baris di `PLACES`.
- Layar pengganti (akses ditolak, belum login siswa, sesi gagal dibuka) memakai `BackIfMissing`.
- Beranda tidak punya tombol Kembali.
- Tujuannya halaman MANABI sebelumnya. Langkah di halaman yang sama (tab, ruang kelas, pertemuan) dilewati, jadi satu tekanan selalu pindah halaman. Dibuka langsung (tautan, QR) = halaman induknya. Pulang ke hasil ujian (`lib/exam-return.ts`) tetap didahulukan.

## Menu Beranda
- `.lp-home` di `landing-nav.tsx`, tepat di kiri Jelajahi. Teksnya ikut pilihan bahasa: Beranda, Home, ホーム.
- Lebar 901 sampai 1100 px dan ponsel sampai 640 px: hanya lambang rumah, namanya tetap terbaca pembaca layar.
- Halaman kelas dan ujian di ponsel tidak punya baris kedua, jadi Beranda ada di baris pertama menu tiga garis. Tombol tiga garis itu sekarang juga tampil di tablet untuk halaman tersebut.

## Pengujian
`node e2e/page-back.mjs` membaca semua `page.tsx`, jadi halaman baru tanpa tombol Kembali langsung gagal. `e2e/top-menu.mjs` menjaga header sampai 360 px.

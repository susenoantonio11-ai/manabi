# Tulisan Jepang tidak diterjemahkan otomatis oleh browser (docs/111)

Diminta user 2026-12-25 09:50 WIB, berlaku di semua halaman.

## Penyebab
Terjemahan otomatis Google di Chrome mengganti huruf Jepang di halaman. Kanji 着 menjadi "arrival" dan 始 menjadi "beginning", sehingga tulisan besar bertumpuk. Bila bahasa situs diganti saat halaman sedang diterjemahkan, teks lama juga tertinggal dan bahasanya bercampur.

## Aturan
- `frontend/src/lib/keep-japanese.ts`, dipasang sekali di `app/layout.tsx`, memberi `translate="no"` pada setiap elemen yang langsung memuat huruf Jepang, termasuk isi yang muncul belakangan. Halaman baru tidak perlu menambah apa pun.
- Hanya tulisan Jepang yang dilindungi. Teks Indonesia dan Inggris tetap boleh diterjemahkan browser. Kalimat campuran yang memuat huruf Jepang tidak ikut diterjemahkan.
- Jangan memasang `translate="no"` untuk seluruh halaman.
- Bahasa situs diganti saat halaman sedang diterjemahkan = halaman dimuat ulang (`auth-i18n.tsx`).
- Skripnya berdiri sendiri (dikirim sebagai teks), jadi jangan memakai impor di dalam `keepJapanese`.

Tes: `e2e/keep-japanese.mjs`, memakai peniru penerjemah yang mematuhi `translate="no"`, karena mesin Google sendiri tidak bisa dijalankan di lingkungan tes.

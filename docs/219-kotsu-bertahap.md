# 219. コツ ditulis bertahap

Diminta user 2026-12-31 08:43 WIB: "apakah bisa pembuatan コツ itu di add material dibuat pilihan bertahap jangan langsung 133 patterns".

Sebelumnya pengisian otomatis (docs/153) berjalan terus sampai semua pola selesai, jadi drafnya menumpuk sebelum sempat ditinjau.

## Cara kerjanya
Tambah Materi > Semua materi > コツ pola, kartu "Diisi otomatis":
- Akun official memilih **Pola per tahap**: 5, 10, 25, 50, atau Semua, lalu menekan "Tulis ... pola".
- AI berhenti tepat setelah jumlah itu. Pola lain tidak ditulis sebelum tombolnya ditekan lagi, termasuk pola yang baru disetujui.
- Belum pernah memilih = tidak ada yang ditulis. Ini juga berlaku untuk pengisian yang sedang berjalan saat versi ini dipasang.
- "Semua" = cara lama, terus berjalan dan ikut mengisi pola yang baru disetujui.
- Hentikan tetap ada. Tahap yang dihentikan dilanjutkan dengan memilih jumlah lagi. Sakelar di Ruang kendali tidak memulai tahap baru.
- Pola yang gagal ditulis AI tidak memakai jatah tahap, dan tidak dicoba lagi di setiap tahap.
- Kartu コツ票 di kanan (tulis per level) juga punya pilihan 5.

Batas per 24 jam, jeda saat jatah AI habis, dan persetujuan akun official tidak berubah. Tahapnya disimpan di `site_settings` (`tip_fill_stage`), hitungannya dari audit log.

## Pengujian
`backend/tests/test_tip_fill.py` dan `node e2e/tip-fill.mjs` sampai 360 px.

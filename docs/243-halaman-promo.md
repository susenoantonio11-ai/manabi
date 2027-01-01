# 243. Halaman promo dan paket

Diminta user 2027-01-01 17:44 WIB: "harus ada panel see all. dan nanti akan dibawa ke halaman khusus promo dan paket program". Mock up
disetujui 17:54 WIB ("oke setuju!").

- Beranda: panel "Lihat semua" tepat di bawah tiga paket (`#paket`), membuka `/promo`. Gerbong Paket Bundling juga membukanya.
- `/promo` (`components/landing/offers-page.tsx`, teks `offers-text.ts`, gaya `offers.css`): pilihan Semua, Paket, Persiapan ujian,
  Kelas, tiket Paket Bundling, tiga paket, tabel isi paket, dua persiapan ujian, enam kelas, empat langkah, dan penutup. Terbuka untuk
  tamu, punya tombol Kembali, dan mengikuti tiga bahasa situs.
- Kartu paketnya SATU komponen dengan beranda (`PackageCards`), isinya di `promo-text.ts`.
- Harga hanya dari `program_packages` (`usePromoPrices`). Belum ada = "Harga segera diumumkan". Di mock up tertulis "Promo utama",
  harga coret, dan masa berlaku. Ketiganya baru dipasang setelah user menetapkan promonya, sementara ini labelnya "Paket utama".

Chat マナビ先生 dulu menjawab "Semua program tanpa biaya". Karena program MANABI berbayar (user 17:03 WIB), jawabannya sekarang
"Program MANABI berbayar. Harganya segera diumumkan." di 12 bahasa. Halaman `/program` belum diubah: aktivasinya masih tanpa
pembayaran sampai user menetapkan harga dan cara bayarnya.

Menunggu user: harga normal, harga promo, masa berlaku, cara pembayaran, dan koreksi isi paket.

Dijaga `e2e/promo.mjs` sampai 320 px.

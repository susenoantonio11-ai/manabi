# 181. Salam tujuh bahasa di shinkansen pita pengumuman

Diminta user 2026-12-28 17:13 WIB: bahasa di shinkansen harus ada bahasa lain, bukan hanya Indonesia.

- Gerbong salam kembali tujuh bahasa dengan urutan dari user: Jepang, Indonesia, Vietnam, Khmer, Myanmar, Thailand, Inggris. Warna tulisannya berbeda per bahasa dan salamnya mengikuti jam perangkat.
- Gerbong salam berselang-seling dengan gerbong pesan (berita, pengingat, Smart Exam Room, Tanya Sensei), supaya setiap bahasa dan setiap pesan cepat terlihat.
- Huruf Khmer, Myanmar, dan Thailand memakai `public/home/train-*.woff2` (Noto, OFL 1.1, dicatat di `public/home/NOTICE.md`). Kalimatnya berubah = buat ulang berkas hurufnya.
- Kode: `landing-promo.tsx`, `.lp-hello` di `landing.css`. Dijaga `e2e/top-menu.mjs` dan `e2e/home.mjs`.

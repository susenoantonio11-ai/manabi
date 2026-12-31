# Smart Exam Room yang ramping

Permintaan user 2026-12-31 23:02 WIB: "coba halaman exam room itu sedikit di rampingkan lagi. font sizenya terlalu besar. halaman pertama harus terlihat plafonnya juga, tampilan sekarang terlalu besar."

- Ruang ujian di page 1 (layar 1200 px ke atas) lebarnya mengikuti tinggi layar: `--w` di `.vr-hall` (`virtual-room.css`). Dari plafon sampai lantai terlihat tanpa menggulung, paling lebar 92% halaman, paling sempit 1040 px.
- Sisa di kiri kanan diisi dinding yang melanjutkan tepi gambarnya (`edge-l.webp`, `edge-r.webp`, satu kolom piksel dari `room.webp` yang ditarik). `room.webp` berubah = buat ulang keduanya.
- Huruf di ruang 7% lebih kecil dari gambar aslinya. Isi layar pengaturan dan info ikut mengecil lewat `--z` (`zoom`) di `stage.tsx`.
- Baris atas 46 px (dulu 56). Judul, angka, dan jarak di Question Bank Analytics serta tampilan ponsel ikut dikecilkan. Tombol ponsel tetap paling kecil 40 px.
- Dijaga `e2e/exam-room.mjs` di 1440x900, 1440x740, dan 1920x950.

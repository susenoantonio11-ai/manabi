# 175. Baris langkah kuning di bawah papan Smart Classroom

Diminta user 2026-12-27 23:28 sampai 23:47 WIB (bagian bawah papan terlalu lebar, cukup sekitar 1 cm, seluruhnya kuning beranda dari ujung ke
ujung kecuali tombol merah), disuruh kerjakan 2026-12-28 13:17 WIB. Berlaku di semua halaman kelas.

## Yang berubah

- Baris lima langkah めあて, 形, 場面, 練習, まとめ sekarang setinggi 40 px (dulu 74 px) dan memakai kuning beranda `#ffd45e` dari tepi kiri
  papan sampai tepi kanan layar. Nama langkahnya rapat di kiri, tidak lagi lima kotak sama lebar.
- Langkah yang sedang dibuka tidak berkotak, hanya bergaris merah tipis di bawahnya. Langkah yang selesai bertanda centang hijau.
- Tombol lanjut ("Lanjut ke Situasi", lalu simpan dan penutupnya) pindah dari atas papan ke ujung kanan baris ini dan berwarna merah. Tombol
  kuning di papan dihapus, jadi hanya ada satu tombol lanjut. `data-testid` tetap (`board-next`, `board-finish`, `board-to-notes`).
- Kayu di bawah papan lebih tipis (14 px, ponsel 12 px).
- Ponsel: tombol lanjut satu baris penuh di atas, lima langkah di bawahnya, masing-masing 44 px supaya mudah ditekan.

## Yang tidak berubah

Isi papan, papan interaktif tiap kelas beserta tombol langkahnya sendiri, ukuran tulisan, Edit papan, dan tinggi ruang satu layar. Perbaikan papan
Percakapan Interaktif dan papan 話す masih desain, belum dipasang.

## Kode dan tes

`components/class/class-board.tsx` (`GO_ARROW`, `nextButton` di dalam `.scr-steps`), `components/class/classroom.css` (`.scr-steps`, `.scr-go`).
`e2e/class-room.mjs` menjaga tinggi, warna, lebar, dan letak tombol lanjut, serta tanpa geser samping di 390 dan 360 px.

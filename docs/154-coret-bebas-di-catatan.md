# 154. Coret bebas di Catatan dan hijau papan sampai ke atas

Diminta user 2026-12-27 13:20 WIB, dari Grammar N2 langkah 形. Berlaku di semua kelas dan level.

## Coret bebas
- Pilihan "Coret bebas" DIHAPUS dari Smartboard. Tempatnya di tab **Catatan**, di bawah Catatan bebas (`free-board.tsx`).
- Dulu coretan hilang begitu papan diganti. Sekarang tersimpan bersama catatan pelajaran (`page.drawing` di `class_notes`, tanpa migrasi), jadi muncul lagi di perangkat lain dan di buku catatan halaman depan kelas.
- Yang disimpan garisnya, bukan gambar: titik x, y di bidang 1200 x 600, paling banyak 1.500 goresan dan 30.000 angka. Batas di `free-board.tsx` dan `class_tools.py` harus sama. Penuh = ditulis di halaman.
- Tab atau aplikasi lama yang belum mengirim `drawing` tidak menghapus coretan yang ada.

## Hijau papan
- Pita hijau polos di atas papan berasal dari baris pilihan papan. Kelas tanpa papan interaktif (Grammar) tidak lagi punya baris itu, jadi papannya langsung di bawah baris atas.
- Kelas dengan papan interaktif tetap punya dua pilihan. Permukaan papannya sekarang milik seluruh bidang (`.scr-boards`), sehingga tombolnya berada di atas hijau yang sama.
- Hijau, kayu, dan alat tulisnya tidak berubah.

## Pengujian
`e2e/class-room.mjs`, `e2e/kanji-classroom.mjs`, dan `backend/tests/test_class_tools.py`.

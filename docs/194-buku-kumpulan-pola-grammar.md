# 194. Grammar Master Class: buku kumpulan pola di bagian atas

Diminta user 2026-12-28 21:33 sampai 22:05 WIB, disetujui dan disuruh kerjakan 22:11 WIB ("tinta hitam saja, seperti coretan kuas, jangan di
stabilo"). Menggantikan papan kalimat di docs/165.

## Yang berubah

- Papan biru dengan tiangnya, rumah-rumah, dan pita pilihan level N4 sampai N1 DIHAPUS. Latarnya kuning polos dengan warna yang sama.
- Tulisan dan tombol di kiri tidak berubah.
- Di kanan ada buku terbuka (`components/grammar/grammar-pattern-book.tsx`) berisi kumpulan pola kalimat yang ditulis tegak dan rapat.
  Lembar pertama N1, lalu dibalik ke N2, N3, N4, N5, dan kembali ke N1. Setiap lembar tampil sekitar 3,6 detik.

## Isinya

- N1 sampai N4 dari nama pola di `curriculum-data.ts`, hanya nama yang pendek dan tanpa keterangan dalam kurung. Tidak ada isi buku.
- N5 dari daftar pola di Tambah Materi (docs/80), karena buku N5 belum ada.
- Kolomnya diisi otomatis sampai penuh, jadi tidak ada pola yang terpotong.

## Hurufnya

- Huruf kuas = sebagian huruf Yuji Boku (SIL OFL 1.1), sumbernya di `public/grammar/NOTICE.md`. Ditebalkan sedikit supaya tintanya hitam pekat.
- Ada kanji baru di nama polanya = buat ulang `public/grammar/kuas.woff2` dengan `pyftsubset`.

## Ukuran

Sama dengan buku di Introduce to Japanese (docs/191): tepinya 2 cm (76px) dari kanan layar di komputer. Ponsel menampilkan satu halaman per level.
Berhenti sendiri saat tidak terlihat, selalu bisa dijeda, dan perangkat yang meminta gerakan dikurangi melihat lembar N1 yang diam.

Dijaga `e2e/grammar-program.mjs` sampai 360 px.

# 191. Introduce to Japanese: buku latihan hiragana di bagian atas

Diminta user 2026-12-28 20:41 sampai 21:03 WIB, disetujui dan disuruh kerjakan 21:17 WIB. Menggantikan papan stasiun di docs/163.

## Yang berubah

- Papan biru dengan tiangnya, kalimat contoh, rumah-rumah, jalan, dan pita biru empat tahap DIHAPUS. Latarnya kuning polos dengan warna yang sama.
- Tulisan dan tombol di kiri tidak berubah.
- Di kanan ada buku latihan terbuka (`components/intro/kana-book.tsx`): 46 hiragana dasar dalam susunan 五十音, dibaca dari kanan ke kiri.
  Setiap kolom ditulis bersamaan, goresan demi goresan menurut urutan KanjiVG. Setelah penuh, lembarnya dibalik dan ditulis lagi.
- Nama, tujuan, dan minggu setiap tahap tetap ada di bagian kurikulum di bawahnya.

## Ukuran

- Komputer: 85% kolom kanan, tepi bukunya 2 cm (76px) dari tepi kanan layar, dan tidak mepet dengan tulisan di kiri.
- Ponsel: selebar halaman, satu halaman buku bergantian, supaya hurufnya tetap besar.

## Cara kerjanya

- Digambar di canvas dari data goresan yang sudah ada (`kana-strokes.json`), bukan berkas video, jadi tajam di semua layar dan tidak menambah unduhan.
- Berhenti sendiri saat tidak terlihat, dan selalu bisa dijeda. Perangkat yang meminta gerakan dikurangi melihat buku yang sudah penuh.
- Sumber goresan tetap satu tautan di bagian bawah halaman (aturan 89).

Dijaga `e2e/introduce-program.mjs` sampai 360 px.

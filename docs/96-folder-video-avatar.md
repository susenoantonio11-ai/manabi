# Folder video avatar dan tanda video di pemilih materi (docs/96)

Permintaan user 2026-12-24 09:18 WIB: pemilih materi memberi tahu materi mana yang sudah punya video avatar, dan daftar video yang sudah tayang disusun dalam folder supaya rapi.

## Pemilih materi
- Berlaku di kedua kartu (naskah AI dan HeyGen) untuk semua jenis materi.
- Video tayang: "▶ ～間 · 0 soal · video tayang". Menunggu tinjauan dan sedang diproses hanya diberi keterangan tanpa "▶".
- Naskah yang belum menjadi video, video gagal, dan video yang ditolak tidak ditandai.
- Pemilihnya tetap `<select>` bawaan browser, jadi tandanya berupa teks.

## Daftar video
- "Belum tayang" di atas: naskah, diproses, menunggu tinjauan, ditolak, gagal.
- "Sudah tayang": folder N5 sampai N1, di dalamnya Bunpou, Kanji, Kosakata, Dokkai, Choukai, Kaiwa. Folder kosong tetap terlihat dengan 0 video.
- Folder JFT, Huruf dasar, Tanpa level, dan Soal Question Bank muncul hanya bila ada videonya.
- Folder video yang sedang dibuka terbuka sendiri. Bila tidak ada, folder video terbaru yang tayang.
- Level dari `source.level` video (`GET /admin/explainer-videos`), tanpa migrasi database. Video lama langsung masuk foldernya.

Uji: `e2e/video-folders.mjs`.

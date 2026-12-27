# Layar Pembahasan, ukuran tulisan papan, dan edit papan di Smart Classroom

Diminta user 2026-12-27 10:30 WIB (tombol putar masuk ke dalam layar dan hilang saat Sensei bicara), desainnya disetujui 10:41 WIB bersama dua permintaan baru: tombol + dan − untuk papan karena hurufnya hilang ke bawah, dan ikon edit papan di Smart Classroom khusus akun official yang hasilnya langsung tampil.

## Layar Pembahasan

- Papannya sampai tepi layar. Semua tombol berada di dalam layar di atas bayangan gelap di bagian bawah (`player-screen.tsx`), dipakai bersama oleh video Sensei dan papan bersuara.
- Tombol dan foto chat hilang 2,5 detik setelah Sensei mulai berbicara. Muncul lagi saat kursor bergerak, layar diketuk, tombol dipilih lewat keyboard, atau dijeda.
- Satu menu roda gigi: Bahasa pengantar, Suara, Subtitle, Kecepatan, Tampilan (bila video dan papan bersuara sama-sama ada), dan Ukuran tulisan.
- Subtitle di dalam layar, naik sedikit saat tombolnya tampil. Keterangan AI dan tautan sumber suara di garis hijau bawah.
- Tinjauan di Tambah Materi tetap memakai susunan lamanya.

## Ukuran tulisan

- `BoardFit` mengecilkan isi papan sampai muat satu layar di komputer. Papan interaktif paling kecil 72%, sisanya digulung di dalam papan. Halamannya sendiri tidak ikut bergulir.
- Tombol − dan + mengubah besarnya dari 60 sampai 200%, ketuk angkanya untuk kembali ke 100%. Pilihannya diingat di perangkat dan sama untuk semua papan.
- Di atas 110% rumus dan contoh menjadi satu kolom supaya judulnya tidak terpotong.
- Rumus seperti "動詞: … い形容詞: …" ditulis satu baris per jenis kata (`formulaRows`).

## Edit papan

- Tombolnya hanya untuk akun official (`canAddMaterial`), dan server menolak akun lain (`AdminUser`).
- Editornya sama dengan Tambah Materi (`board-editor.tsx`), dibuka menutupi layar oleh `room-board-edit.tsx`.
- Pelajaran yang punya video: yang diubah tulisan papan video itu, ucapan Sensei tetap.
- Pelajaran tanpa video: papannya disimpan di tabel `lesson_boards`, dibaca lewat `GET /study/explainers/boards`, disimpan atau dikembalikan lewat `PUT` dan `DELETE /admin/explainers/boards`. Tulisannya sama di semua bahasa situs.
- Urutan papan di langkah 形: video, papan yang disusun akun official, naskah papan bersuara, data pelajaran.
- Siswa yang sedang membuka kelas mendapat papan baru tanpa memuat ulang.

## Tes

`e2e/explainer-screen.mjs` (1440, 1280, 390, 360 px, `ONLY=boards,video,laptop,phone,script,edit`) dan `backend/tests/test_lesson_board.py`. Pilihan menu di tes lain lewat `e2e/player-menu.mjs`.

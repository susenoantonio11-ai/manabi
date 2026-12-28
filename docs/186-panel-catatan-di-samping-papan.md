# 186. Panel catatan di samping papan

Diminta antonio 2026-12-28 18:34 dan 18:36 WIB, disetujui 19:48 WIB ("Kerjakan, tab Catatan tetap ada").

## Yang berubah

- Alat keempat **Catat** di baris atas ruang kelas, di samping Peserta, Kamus, dan Tugas. Tampil di Smartboard dan Pembahasan untuk siswa dan akun official. Di tab Catatan, Latihan, dan Materi tidak tampil.
- Panelnya memperkecil papan atau video, tidak menutupinya. Berdampingan di komputer dan tablet mendatar, di bawah papan di tablet tegak dan ponsel. Video tidak dimulai ulang saat panel dibuka atau ditutup.
- Isinya catatan yang sama dengan tab Catatan. Tulisan tersimpan sendiri sebagai draf, dan tombol Simpan memasukkannya ke My Learning (docs/184). Catatan ketik ada di balik tombol Tampilkan catatan ketik.
- Kertas di panel digulung dan memanjang sendiri saat hampir penuh (paling panjang 6000 pada lebar 1200). Tombol Urungkan membuang goresan terakhir. Membersihkan seluruh kertas hanya di tab Catatan.

## Pensil, jari, dan telapak tangan

- Pensil langsung menulis. Sebelum pensil pernah dipakai, satu jari juga menulis.
- Sesudah pensil dipakai, jari hanya menggulung kertas sampai halamannya dimuat ulang. Sentuhan dalam 0,6 detik sesudah pensil dianggap telapak tangan.
- Dua jari selalu menggulung.

## Yang ikut dibetulkan

- Coretan yang lebih panjang dari layar dulu mengecil di tab Catatan, sekarang digulung.
- Di layar selebar tepat 1180 px panel Pilih kategori menutupi isi begitu halaman dibuka, sekarang tertutup dulu seperti di tablet lain.

## Batasnya

Kertasnya selalu selebar 1200 satuan. Tulisan dari panel yang sempit terlihat lebih besar di tab Catatan, dan sebaliknya. Pensil diuji dengan masukan pensil buatan di Chromium, belum di tablet sungguhan.

## Berkas

`room-notes.tsx` (`NotePanel`, `SaveButton`), `free-board.tsx`, `class-shell.tsx`, `class-room.tsx` (`beside`), `class-tabs.css`. Tes: `e2e/note-panel.mjs`.

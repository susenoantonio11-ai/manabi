# 153. Bagian tetap コツ di setiap pembahasan pola

Diminta user 2026-12-27 12:21 WIB: janji "setiap pembahasan punya trik" belum benar, karena papan tidak punya tempat khusus trik dan Tips ujian boleh kosong.

## Yang berubah untuk siswa
Setiap papan pola punya bagian **コツ** di tempat yang sama, yaitu paling bawah (`board-tip.tsx`):
- papan 形 di Smartboard (Grammar dan pelajaran pola JFT)
- papan bersuara, di bagian まとめ
- papan video, muncul setelah semua poin dibahas. Video lama ikut mendapatkannya tanpa dibuat ulang, tetapi Sensei di video lama tidak mengucapkannya
- unduhan video dengan papan, dibuat ulang bila コツ-nya berubah

Papan yang susunannya diatur admin tetap memakai kanvas 780 x 320. Kanvasnya hanya mengecil utuh untuk memberi tempat.

## Dari mana isinya
- Tabel `pattern_tips`, satu baris per pola. Siswa hanya menerima kolom `live`, yaitu isi yang **disetujui akun official**.
- AI menulis draf hanya dari materi pola itu di Grammar Library: arti, rumus, nuansa, kesalahan umum, pola mirip, contoh, dan Tips ujian bila ada. Untuk JFT dari isi pelajarannya. Soal Question Bank sengaja tidak dikirim supaya jawabannya tidak bocor.
- AI memeriksa draf itu sekali lagi. Yang diragukan, dan yang mengutip tulisan Jepang yang tidak ada di materi, ditandai "Perlu dilihat" dan tidak ikut disetujui sekaligus. Pemeriksaan ini membantu, bukan jaminan benar.
- Pola yang materinya terlalu sedikit tidak dikirim ke AI. Guru menulisnya sendiri.
- `exam_tips` di Grammar Library tidak pernah ditimpa.
- Belum disetujui = bagian コツ tidak tampil, tidak diisi teks umum.

## Tempat meninjau
Tambah Materi > Semua materi > **コツ pola** (`?section=all&tips=1`, `tip-desk.tsx`): hitungan N5 sampai N1 dan JFT, tulis dengan AI atau sendiri, tinjau, ubah tiga bahasa, tulis lagi, setujui satu atau yang lolos sekaligus, tarik dari siswa. Kartu yang sama ada di tinjauan naskah dan video. Naskah atau video pola tanpa コツ mendapat peringatan, bukan ditahan.

Yang diubah pada コツ yang sudah tampil langsung berganti di siswa. "Tulis lagi" tidak menghapus yang lama sebelum penggantinya disetujui. Naskah AI yang baru mengucapkan コツ yang sudah disetujui dan dilarang mengarang trik.

## Diisi otomatis (diminta user 2026-12-27 13:31 WIB)
Pola yang pembahasannya sudah disetujui (papan bersuara atau video) tetapi belum punya コツ diisi server sendiri (`services/tip_fill.py`), paling banyak 4 pola per kelompok, termasuk pelajaran pola JFT.
- Hasilnya **selalu draf** yang sudah diperiksa ulang. User memilih menyetujuinya sekaligus lewat tombol "Setujui ... yang lolos pemeriksaan", jadi tidak ada yang tampil ke siswa tanpa persetujuan.
- Bertahap sejak 2026-12-31, lihat docs/219. Meja コツ pola punya kartu "Diisi otomatis" dengan sisa pola dan tombol Hentikan.
- Paling banyak `TIP_FILL_DAILY_LIMIT` kelompok per 24 jam (awalnya 20, jadi 80 pola dan 40 permintaan AI). Jatah AI habis = berhenti satu jam, lalu dilanjutkan sendiri.
- Tidak menimpa draf atau コツ yang ada. Draf yang dibuang, コツ yang ditarik, dan pola yang materinya kurang tidak ditulis lagi, hanya dihitung sebagai "perlu kamu tulis sendiri".
- Mesin antreannya sama dengan subtitle (`services/background_fill.py`).

## Pengujian
- `backend/tests/test_tip_fill.py` dan `node e2e/tip-fill.mjs` untuk pengisian otomatis
- `backend/tests/test_pattern_tips.py`
- `node e2e/pattern-tips.mjs` (1440, 1280, 390, 360 px). `ONLY=board` dan `WIDTH=` untuk sebagian.

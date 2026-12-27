# 160. Pintu lima kelas: menu langsung ke ruang belajar

> Sejak docs/165, `/grammar` menampilkan halaman penjelasan program dulu untuk semua orang, dan tombolnya yang membuka ruang kelas.

> Introduce to Japanese juga langsung ke ruangnya sejak docs/163.

Diminta user 2026-12-27 19:02 WIB, berlaku untuk lima kelas ("dibuat sama"): Vocabulary, Kanji, Grammar, Reading, dan Daily Conversation.
Sebelumnya siswa melewati dua halaman (pintu kelas, lalu halaman depan) sebelum sampai ke ruang belajar. Pilihan kelas dan level sudah ada di
panel Pilih kategori di dalam ruang, jadi keduanya dihapus.

## Siapa menuju ke mana

| Pembuka `/vocabulary`, `/kanji`, `/grammar`, `/practice/reading`, `/practice/choukai` | Tujuan |
| --- | --- |
| Siswa dengan program aktif dan akun official | Ruang kelasnya |
| Tamu dan akun tanpa program aktif | `/smart-classroom` |

Keputusannya hanya di `doorTarget()` (`frontend/src/lib/class-doors.ts`). Tamu dialihkan `proxy.ts`, yang sudah login oleh `ClassDoor`. Alamat ruangnya
sendiri (`/grammar/learn` dan seterusnya) tetap dijaga server seperti sebelumnya.

**Rencana user (19:06 WIB), belum dikerjakan:** dua materi pertama nanti gratis ditonton umum. Saat itu cukup `doorTarget()` dan penjagaan server
yang diubah. Jangan membuka aksesnya sebelum user menyuruh.

## Pelajaran yang dibuka

Dipilih `useRoomStart()` (`components/class/class-dashboard.tsx`), sekali saat ruang dibuka tanpa menunjuk pelajaran:

1. Pelajaran dari tautan selalu dipakai.
2. Pelajaran berikutnya, bila punya video Sensei yang tayang.
3. Pelajaran sesudahnya di level, modul, atau set yang sama yang belum selesai dan punya video.
4. Tidak ada yang punya video: pelajaran berikutnya.

Yang punya video atau papan bersuara dibuka di tab Pembahasan, yang lain di Smartboard. Grammar tanpa level di alamatnya memakai level terakhir
siswa, atau level termudah yang punya video. Daftar yang bisa ditonton dari `GET /study/explainers/watchable?kind=`, hanya yang sudah disetujui.

## Isi halaman lama sekarang di mana

| Dulu di halaman pintu atau halaman depan | Sekarang |
| --- | --- |
| Pencarian, favorit, daftar modul atau set, asal-usul kanji, koleksi kata | Tab Materi, bagian Daftar materi |
| Buku catatan, riwayat latihan, sisa pertemuan, tujuan mingguan | Tab Catatan, di bawah catatan pelajaran |
| Waktu belajar 10, 25, 45 menit dan video panduan | Pengaturan di ruang |

Tidak dipindahkan: penjelasan bergaya promosi, daftar "perlu diulang" (kartu yang jatuh tempo tetap ada di Flashcard dan lonceng), dan hitungan
tanggal selesai per level di halaman pintu.

- Tombol Keluar menuju daftar program (`/#program`), tombol Kembali ke halaman sebelumnya.
- Alamat lama tetap jalan: `?view=dashboard` membuka ruangnya, `/library/kanji` dan `/library/vocabulary` membuka pencariannya di tab Materi.
- Introduce to Japanese, JFT, dan Materi dari Sensei tetap memakai halaman depan (`ClassFront`).

## Pemeriksaan

`e2e/class-entry.mjs` (data uji `e2e/class-entry-seed.py`, hanya database lokal): lima kelas sebagai tamu, akun tanpa program, siswa, dan akun
official di 1440, 390, dan 360 px. Papan tiap kelas: `vocabulary-room.mjs`, `reading-room.mjs`, `choukai-room.mjs`, `kanji-classroom.mjs`.

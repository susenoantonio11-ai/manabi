# 221. Ruang terang untuk video Sensei seluruh badan

Disetujui user 2026-12-31 16:44 dan 16:49 WIB. Menggantikan studio batu dan kayu (docs/220) HANYA untuk video Sensei yang terekam seluruh badan. Video lama setengah badan tetap papan tulis lama, papan bersuara dan tab Materi tidak berubah.

## Yang tampil
- Latar `public/classroom/studio/room-4.webp`: ruang terang dari gambar user (plafon berlampu, dinding layar LED biru tua melengkung, kotak peserta di kiri dan kanan, meja kayu). Wajah peserta sedikit buram dan bertitik hijau (user 16:53 dan 16:54 WIB). Wajah dan titik itu hiasan ruangan, bukan data siswa.
- Papan pembahasan tampil sebagai layar putih di dinding LED, komponennya tetap sama.
- Sensei berdiri di belakang meja dan terlihat sampai paha. Videonya tetap rekaman seluruh badan, bagian bawahnya tertutup `desk-4.webp` (meja, laptop, tanaman) yang digambar di depan Sensei.
- Tanda LIVE di dinding menyala merah hanya selama video diputar (`.is-live`), abu-abu sebelum itu (user 16:13 WIB).
- Garis keterangan video AI di bawah tetap ada.

## Kode
Semua aturan ada di akhir `frontend/src/components/class/studio.css`, dengan pemilih `.exp.exp:has([data-full]) .exp-screen.is-video`. Berlaku di kelas dan di pemutar Tambah Materi.

## Tata letak mengikuti design (user 2026-12-31 17:00 sampai 17:03 WIB: "semua harus mirip", plafon harus ada)
- Layar 761 px ke atas: seluruh gambar ruang tampil dari plafon sampai meja (`aspect-ratio`), tidak dipotong lagi.
- Layar 1024 px ke atas (`is-wall`): baris atas putih ruang kelas tidak dipakai. Kembali, empat tab kapsul, LIVE, waktu, dan nama kelas berada di kepala dinding layar. Panel kiri berisi Alur (bagian video, ditekan = lompat ke bagian itu, yang lewat kuning, yang sekarang biru muda) dan tombol Roadmap yang membuka panel kategori. Baris tombol di bawah layar: putar, suara, waktu, edit papan (official), subtitle, pengaturan pemutar, layar penuh, lalu Peserta, Kamus, Tugas, Catat, Tambah Materi (official), Pengaturan ruang, Keluar. Garis play tipis di atas baris itu. Tombolnya selalu terlihat.
- Di bawah 1024 px: baris atas ruang kelas tetap di tempatnya tetapi biru dinding layar dengan tab kapsul, dan Alur menjadi satu baris tombol di bawah layar.
- Sensei sudah berdiri di ruang sebelum video diputar. LIVE abu-abu sampai diputar.
- Kode: `room-wall.ts` (tempat di dinding yang didaftarkan pemutar), `player-screen.tsx` (prop `wall`), `class-room.tsx` (mengisi tempat itu lewat portal), `video-figure.tsx` (`onFull`), gaya di akhir `studio.css`.

## Belum dikerjakan
- Tab Materi, Latihan, dan Catatan dengan ruang yang sama (design Materi menunggu penilaian user). Papan bersuara dan video lama tidak berubah.
- Layar papan belum melengkung, hanya dindingnya.
- Tes e2e lama `class-room.mjs` dan `explainer-screen.mjs` sudah gagal sebelum perubahan ini (ditulis untuk papan hijau), belum disesuaikan.

## Pemutar di Tambah Materi (user 2026-12-31 17:37 WIB)

- Laporan user: di Tambah Materi tata letak tombol dan tombol putar masih design lama.
- Sebab: pemutar di luar ruang kelas masih memakai baris tombol lama di bawah papan, dan ruang terang baru muncul setelah bingkai pertama video terbaca.
- Sekarang pemutar tinjauan dan Edit di papan memakai `PlayerScreen` yang sama (`solo`): LIVE, Alur, garis play, dan tombol putar di dalam dinding layar. Tombol ruang kelas (tab, waktu, alat) tidak ada di sana.
- Video seluruh badan dikenali dari ukuran rekamannya yang tegak (`tall` di `video-figure.tsx`), hasil baca bingkai tetap menang bila sudah ada.
- Pemutar yang lebarnya di bawah 600 px (ponsel): tombol di dalam layar dan Alur satu baris di bawahnya, sama dengan kelas di ponsel.
- Video lama setengah badan tidak berubah.

## Susunan meja (user 2026-12-31 19:05 sampai 19:16 WIB)
- Lengkung kayu di belakang Sensei, bukan di depannya. Yang digambar di depan Sensei hanya meja, laptop, buku, pot tanaman, dan tempat pensil (`desk-4.webp`).
- Pot tanaman dan tempat pensil pindah ke kanan buku, supaya kedua paha dan tangan Sensei terlihat jelas sampai tepi meja.
- Sisa gambar kaki dari foto ruang yang lama dihapus dari `room-4.webp`.
- Nama berkas diganti (`-2`) supaya gambar lama tidak tersisa di browser.

## Laptop dan buku digeser (user 2026-12-31 19:43 WIB)

Tangan Sensei masih tertutup laptop. Laptop dan buku digeser ke kanan sampai tangan terlihat, pot tanaman dan tempat pensil di ujung kanan meja. Berkasnya `room-4.webp` dan `desk-4.webp`. Videonya tidak dirender ulang.

## Laptop diganti foto dari user (2026-12-31 20:00 WIB)

Laptop di meja diganti foto laptop perak kiriman user, ditempel utuh tanpa digambar ulang, terbuka ke arah Sensei. Aset `room-4.webp` dan `desk-4.webp`.

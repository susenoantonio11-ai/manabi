# 221. Ruang terang untuk video Sensei seluruh badan

Disetujui user 2026-12-31 16:44 dan 16:49 WIB. Menggantikan studio batu dan kayu (docs/220) HANYA untuk video Sensei yang terekam seluruh badan. Video lama setengah badan tetap papan tulis lama, papan bersuara dan tab Materi tidak berubah.

## Yang tampil
- Latar `public/classroom/studio/room.webp`: ruang terang dari gambar user (plafon berlampu, dinding layar LED biru tua melengkung, kotak peserta di kiri dan kanan, meja kayu). Wajah peserta sedikit buram dan bertitik hijau (user 16:53 dan 16:54 WIB). Wajah dan titik itu hiasan ruangan, bukan data siswa.
- Papan pembahasan tampil sebagai layar putih di dinding LED, komponennya tetap sama.
- Sensei berdiri di belakang meja dan terlihat sampai paha. Videonya tetap rekaman seluruh badan, bagian bawahnya tertutup `desk.webp` (meja, laptop, tanaman) yang digambar di depan Sensei.
- Tanda LIVE di dinding menyala merah hanya selama video diputar (`.is-live`), abu-abu sebelum itu (user 16:13 WIB).
- Garis keterangan video AI di bawah tetap ada.

## Kode
Semua aturan ada di akhir `frontend/src/components/class/studio.css`, dengan pemilih `.exp.exp:has([data-full]) .exp-screen.is-video`. Berlaku di kelas dan di pemutar Tambah Materi.

## Belum dikerjakan
- Panel Alur dan Roadmap, empat tab, dan baris tombol di dalam dinding LED seperti di gambar design. Sekarang masih memakai baris atas dan tombol pemutar yang ada.
- Tab Materi dengan ruang yang sama (design menunggu penilaian user).
- Layar papan belum melengkung, hanya dindingnya.

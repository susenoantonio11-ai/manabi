# 220. Studio Smart Classroom

Disetujui user 2026-12-31 14:20 WIB (gambar studio), disuruh kerjakan 14:55 WIB.

## Yang berubah
- Ruang kelas memakai studio dari gambar user (`frontend/public/classroom/studio/`): `studio.webp` untuk Pembahasan, `wall.webp` (dinding batu dengan monitor TV, tanpa meja) untuk tab Materi. Layar TV di gambar dikosongkan, isi papan tampil di atasnya.
- Empat tab: Materi, Pembahasan, Latihan, Catatan. Tab Smartboard dan Materi digabung menjadi Materi. Daftar materi lama (pencarian, favorit, modul, slide) dibuka lewat tombol "Daftar materi" di baris langkah, dan kembali lewat "Layar materi". Alamat lama `?tab=material` dan `?tab=slide` tetap terbuka.
- Isi papan tetap komponen yang sama (ClassBoard, papan interaktif, PointsBoard). Di dalam layar TV warnanya dibalik lewat `--tv-ink`, jadi kapur terang menjadi tinta gelap di layar putih. Tidak ada papan kedua.
- Pembahasan: Sensei yang terekam seluruh badan (`data-full` dari `video-figure.tsx`) berdiri di lantai di kiri TV, video setengah badan tampil di depan dan terpotong tepi bawah layar. Lambang di dinding kanan hanya tampil bila muat utuh. Garis keterangan AI di bawah tetap ada.
- Tanpa kuning di ruang kelas: baris langkah berupa tombol putih di atas dinding, 次へ merah lambang `#D00206`, sorotan pelajaran di roadmap dihapus, alat berwarna krem.
- Ponsel: tab Materi memakai layar selebar ponsel berbingkai TV (papan interaktif butuh ruang), Pembahasan memperlihatkan TV dari dekat dengan Sensei di bawahnya.

## Perubahan 15:50 WIB
- Video lama (Sensei setengah badan) tetap memakai papan tulis lama di bagian video Pembahasan, atas permintaan user. Studio hanya tampil bila Sensei terekam seluruh badan (`data-full`, dikenali dari bentuk badannya di video).
- Pemutar tinjauan video di Tambah Materi memakai studio yang sama, Edit di papan tetap ada.

## Kode
- `frontend/src/components/class/studio.css` (semua aturan tampilan baru, hanya di dalam `.scr-room`).
- `class-board.tsx` (`.scr-tv`, tombol Daftar materi), `class-room.tsx` (empat tab), `video-figure.tsx` (`data-full`).

## Belum
- Pantulan sepatu di lantai belum ada, hanya bayangan.
- Unduhan video dengan papan, animasi kelas di beranda, dan video panduan masih tampilan lama.
- Tes e2e yang memeriksa papan hijau dan baris kuning (`class-room.mjs`, `class-tabs.mjs`, `explainer-screen.mjs`) belum disesuaikan.
- Gambar studio 1670 px, jadi agak lembut di layar besar.

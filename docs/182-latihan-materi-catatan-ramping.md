# 182. Latihan, Materi, dan Catatan yang ramping

Diminta user 2026-12-28 16:47 WIB: ketiga halaman di ruang Smart Classroom masih memakai desain lama dan tidak ramping. Desainnya
disetujui 16:58 WIB. Hanya tampilan yang berubah. Isi, tombol, alur, API, dan data tetap, di semua kelas.

## Ukuran dan warna

- Ukurannya sama dengan Tambah Materi yang ringkas (docs/176): tab tipis 40 px bergaris bawah merah, tombol 32 sampai 34 px (ponsel 40 px),
  nama bagian di kiri dan isinya di kanan, garis tipis, tanpa kartu.
- Biru nila `#26325c` = yang dipilih, kuning beranda `#ffd45e` = penanda, hijau = benar. Merah hanya di garis tab aktif dan SATU tombol utama.
- Tanpa merah muda, bayangan merah, atau kotak bergaris merah di Materi (user 16:57 WIB), juga di "Tanggal selesai" Introduce to Japanese.
- Panel "Kapan modul ini selesai?" kuning beranda (user 16:57 WIB), juga di halaman depan JFT dan Materi dari Sensei.
- Ponsel: tombol merah selalu di bawah layar, di kiri foto Sensei. Tanpa geser samping di 360 px.

## Isi tiap tab

- **Latihan**: jenis latihan sebagai tab tipis dengan jumlah soalnya, pengaturan di kiri, kertas 練習プリント bertitik dan tombol mulai di kanan
  (256 px). Mengerjakan dan hasil memakai ukuran yang sama.
- **Materi**: tombol baca dan nomor materi di ujung kanan baris tab. Pelajaran di kiri, status belajar dan tombol latihan di kanan. Rumus
  ditulis dalam kotak. Daftar materi berupa baris, bukan kartu besar.
- **Catatan**: buku terbuka. Halaman kiri tulisan, halaman kanan Coret bebas (bidang persegi 1200 x 1200, coretan lama tetap terbaca).
  Daftar catatan, riwayat, kemajuan modul, dan tanggal selesai di kolom kanan.

## Tempat gayanya

`components/class/class-tabs.css` (semuanya di bawah `.ctb`) dan `components/class/material-practice/material-practice.css`. Tombol di baris tab
dipasang lewat `TabTools`, kolom kanan lewat `TabColumns` (`class-tabs.tsx`). Tombol merah dibungkus `.ctb-dock`.

Dijaga `e2e/class-tabs.mjs` di 1440, 390, dan 360 px.

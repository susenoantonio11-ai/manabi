# Ruang Smart Classroom selebar layar

Diminta user 2026-12-27 07:08 WIB, desain ruangnya disetujui 08:12 WIB ("setuju tapi untuk judul pola 〜がする tetap warnanya kuning. artinya putih." lalu "ubah semua halaman"), chat mengambang disetujui 08:20 WIB ("setuju kerjakan! icon chat yang di atas tidak perlu di pasang lagi kalau begitu."). Berlaku untuk ruang belajar di semua halaman kelas. Halaman depan kelas tidak berubah.

## Susunannya

- **Tanpa tombol Dengar.** Tombol Dengar di pojok kiri bawah papan dihapus di semua langkah (user 09:02 WIB), karena penjelasan bersuara ada di video Pembahasan. Suara di papan interaktif, Kamus, dan Chat tetap.
- **Selebar layar.** Tanpa kotak luar bergaris hitam. Di komputer ruangnya tepat satu layar: header situs, baris atas 64 px, papan, lima langkah, garis bawah hijau. Papan interaktif dan pelajaran yang isinya lebih panjang tetap bisa digulung.
- **Baris atas putih:** Kembali, tombol kelas dan level (mis. 文 Grammar N4), lima tab dengan garis merah di bawah tab aktif, waktu, Tambah Materi (hanya akun official), tiga alat berwarna (Peserta, Kamus, Tugas), Pengaturan, Keluar. Tidak ada ikon Chat di sini.
- **Panel kategori** di kiri, putih tanpa warna: enam kelas, level yang punya materi, dan roadmap di bawah level yang terbuka (`class-category.tsx`). "Sembunyikan" menutupnya, tab kecil "Pilih kategori" di tepi papan atau tombol kelas di baris atas membukanya lagi. Pilihan ini diingat di perangkat. Seluruh isinya digulung di dalam panel.
- **Papan:** hijau dan teksturnya tidak berubah, kayu hanya di bawah, sampai tepi kanan layar. Judul pola kuning, artinya putih.
- **Lima langkah** hanya bahasa Jepang (めあて 形 場面 練習 まとめ) di atas kuning krem. Nama langkahnya dalam bahasa siswa tetap dibaca pembaca layar dan muncul saat disorot.
- **Garis bawah hijau** berisi petunjuk Favorit dan tautan sumber suara.
- **Peserta, Kamus, Tugas** terbuka di kanan papan. Di bawah 1180 px panelnya menumpang di atas papan, di ponsel naik dari bawah layar.

## Chat mengambang

`class-chat.tsx`, bentuknya sama dengan chat di beranda. Tertutup = foto bulat Sensei di kanan bawah. Dibuka = jendela di atas papan, papannya tidak menyempit. Tombolnya: kecilkan (percakapan tetap), layar penuh (Esc keluar), tutup. Di komputer jendelanya digeser lewat kepalanya dan tidak bisa keluar dari layar. Di ponsel setengah layar dari bawah. "Tulis di papan" di layar kecil mengecilkan chat supaya tulisannya terlihat. Halaman depan kelas dan Tambah Materi memakai alat Chat seperti sebelumnya.

## Teknis

- Lebar layar penuh lewat penanda `html[data-class-room]` yang dipasang `ClassRoom` selama ruang terbuka, bukan `:has()`, karena Next menyimpan halaman sebelumnya di DOM (aturan 34).
- `--room-top` = tinggi header situs yang diukur, `--stage` = tinggi papan dan panel.
- Halaman kelas baru yang punya level wajib mengisi prop `levels` di `ClassShell`. Level yang ditampilkan hanya yang punya materi.
- Bingkai kayu dan warna papan tetap dari `.avr-chalk` di globals.css, ruang hanya mengubah sisi bingkai yang tampil.

## Tes

`e2e/class-room.mjs` (komputer, siswa, 390 dan 360 px) dan `e2e/class-dashboard.mjs`.

# Bagian atas halaman Smart Classroom

Diminta user 2026-12-27 20:13 WIB (warna sama dengan beranda, jangan terlihat seperti gambar AI atau animasi), arahnya ditetapkan 20:20 WIB (Sensei di depan lingkaran putih, percakapan beberapa bahasa keluar di sekelilingnya), dan disuruh kerjakan 20:27 WIB (foto = foto ikon chat, enam bahasa).

- Berlaku di `/smart-classroom` dan di halaman depan kelas yang masih memakainya (Introduce to Japanese, JFT, Materi dari Sensei), satu komponen `SmartRoomHero`.
- Latar kuning beranda, judul huruf kuas biru nila dan merah. Judul bahasa Jepang memakai huruf tebal biasa karena huruf kuasnya tidak punya huruf Jepang.
- Percakapan 〜たら: Indonesia, Inggris, Vietnam, Khmer, Myanmar, Jepang. Isinya tetap di semua bahasa situs, tidak diterjemahkan browser, dan ditandai "Contoh percakapan.". Khmer, Myanmar, dan Vietnam belum diperiksa penutur asli.
- Foto: `MANABI_SENSEI.large` dan `half`, yaitu `home/sensei.webp` yang sama. Ikonnya hanya 320 px, jadi diperbesar 3 kali dengan EDSR dan latarnya dihapus. Foto ikon diganti = buat ulang keduanya. Sumber di `public/home/NOTICE.md`.
- Ponsel: foto di atas, percakapan dua kolom. Di bawah 1280 px percakapannya pindah ke bawah kalimat pembuka.
- Video promosi (`classroom-promo`) tetap bisa dipasang lewat Kelola Video: tombol tonton tampil di bawah kalimat pembuka, dan videonya menggantikan foto dan percakapan saat diputar.
- Dihapus: gambar kelas dengan jendela, jam, bangku siswa, dan layar papan.
- Tes: `e2e/smart-classroom.mjs`.

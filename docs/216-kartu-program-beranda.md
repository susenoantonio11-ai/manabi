# Kartu program beranda yang menumpang di panel kuning

Diminta user 2026-12-30 21:34 WIB ("jangan terlalu mepet", "design cardnya harus berada di atas canvas background dasar", "tambahkan see all programs, yang dikasih tau yang utama aja"), 21:40 WIB ("canvas itu seperti menimpa bukan menyatu", nama mengikuti bahasa yang dipilih siswa), disuruh kerjakan 21:45 WIB.

- Bagian `#program` di beranda: judul di panel kuning `#ffd45e` bersudut bulat, dan kartu putih berbayang menumpang di tepi bawah panel itu.
- Yang langsung terlihat hanya empat program utama, berurutan: Persiapan & Simulasi Ujian JLPT, Persiapan & Simulasi Ujian JFT, Introduce to Japanese, Grammar Master Class (`MAIN_PROGRAMS` di `home-sections.tsx`).
- Tombol "Lihat semua program" membuka empat kelas lain di tempat (Vocabulary, Kanji, Reading, Daily Conversation), lalu menjadi "Tampilkan lebih sedikit". Kedelapan kartu selalu ada di halaman, jadi tidak ada kelas yang tidak terjangkau.
- Nama program mengikuti bahasa situs: bahasa Jepang memakai `T.links` (はじめての日本語, 文法マスタークラス, dan seterusnya) serta `COURSE_LABEL_JLPT_JA` dan `COURSE_LABEL_JFT_JA`.
- Gambar kartu berlatar warna lembut dengan tulisan hitam, biru tua dan hijau tua tidak dipakai lagi.
- Komputer empat kolom berjarak 32 px, 821 sampai 1240 px dua kolom, ponsel satu kartu per baris (tulisan kiri, gambar 122 px di kanan).
- Tanda `#program` tidak berubah. Gayanya di `components/landing/home.css`, dijaga `e2e/home.mjs` dari 320 sampai 1280 px.
- Kanvas desain: `/mnt/project-files/kartu-program-desain/`.

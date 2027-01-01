# 242. Beranda sebagai halaman promosi

Diminta user 2027-01-01 16:26 WIB: beranda masih memakai desain lama, padahal Smart Classroom dan Exam Room sudah baru, dan konsepnya
halaman promosi yang menarik banyak pengguna. Koreksi user sampai 17:22 WIB: tidak terlalu penuh warna, semua isi di latar putih
terangkat seperti lapisan kedua, programnya berbayar, soal choukai format N3, dan promo datang satu per satu seperti shinkansen.
Disetujui 17:42 WIB: "oke kerjakan!. tapi buat ramping font size jangan terlalu besar dan mengganggu penglihatan."

## Isi halaman (`components/landing/promo-*.tsx`, gaya `promo.css`, teks `promo-text.ts`)

1. Layar pertama: ruang Smart Classroom, Manabi Sensei, dan layar pelajaran (video `home-promo`, belum ada = gambar contoh 〜最中に).
2. Coba dulu: menulis あ, menjawab satu soal, contoh tanya jawab.
3. Smart Classroom.
4. Kereta program: JFT, JLPT, Introduce to Japanese, Grammar, Paket Bundling, 30 detik per program, bisa dijeda dan dipilih.
5. Tiga pilihan paket, lalu delapan program.
6. Panel Persiapan yang berjalan seperti video: 聴解 N3 (naskah, terjemahan, Kamus, pembahasan), lalu 読解 N3 (hiragana, arti kata,
   Favorit, analisis). Suaranya hanya menyala bila ditekan.
7. Empat pertanyaan, alasan MANABI ada, dan kartu penutup navy muda bersinar.

## Ketentuan

- Harga hanya dari `program_packages`. Belum ada = "Harga segera diumumkan". Jangan menulis gratis, tanpa biaya, atau promo karangan.
- Jumlah soal dan simulasi hanya dari `/site/exam-stock`. Angka pertemuan, hari, dan pola dari data kurikulum.
- Soal contoh buatan MANABI. Soal ujian resmi dari paket simulasi tidak dipakai di halaman promosi karena hak ciptanya.
- Panel yang bergerak memakai satu jam (`useShow`): berhenti di luar layar, saat dijeda, dan bila perangkat meminta gerakan dikurangi.
- Tanda `#program`, `#jam1`, `#jam5`, `#sensei`, `#filosofi`, `#paket` jangan diubah.

## Yang dihapus

Panel kuning, laptop 3D, animasi lima adegan, papan jadwal 10, 25, 45 menit, kartu ujian, dan kertas tulis penutup. Videonya yang lama
(`home-classroom`, masih bergambar papan hijau) tidak ditampilkan lagi tetapi tetap tersimpan.

## Batas yang diketahui

- Gambar pelajaran 〜最中に disusun dari ruang, papan, dan figur milik MANABI. Video aslinya dipasang akun official lewat Kelola Video.
- Isi ketiga paket adalah usulan, belum dikonfirmasi user. Pembayaran di situs belum ada.

Dijaga `e2e/home.mjs` sampai 320 px.

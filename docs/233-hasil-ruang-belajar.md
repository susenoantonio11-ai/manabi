# Halaman hasil Ruang Belajar yang terbaca

Dilaporkan user 2027-01-01 10:05 WIB (huruf hitam di latar biru tua), design disetujui 10:17 WIB.

- Dua panel neon: kiri hasil sesi (bisa sendiri hijau, benar dengan bantuan biru muda, perlu diulang kuning, dan batang kemajuan), kanan empat langkah berikutnya yang bernomor. Ponsel satu kolom.
- Semua tombol dan tujuannya tetap.
- Penyebab huruf hitam: aturan umum `.mcl-scope` di `globals.css` menghitamkan judul dan huruf tebal. Di ruang neon huruf tebal sekarang mengikuti warna tempatnya, sedangkan halaman soal, kertas nomor, dan chat Sensei yang berlatar putih tetap hitam.
- Gayanya di `components/exam-prep/prep-neon.css`. `e2e/study-room.mjs` memeriksa setiap layarnya dari tulisan yang warnanya hampir sama dengan latarnya.

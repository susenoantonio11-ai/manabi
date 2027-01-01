# Persiapan dan Ruang Belajar di ruang neon

Diminta user 2027-01-01 07:18 WIB ("sekarang ubah ruang persiapan juga"), pilihannya 07:26 WIB ("dibuat sama seperti yang sudah ada di class exam"),
disuruh kerjakan 07:45 WIB ("kerjakan semua").

- `/exam/prep` dan `/exam/study` memakai ruang yang sama dengan `/exam`: plafon putih, layar biru bercahaya, lantai neon. Gayanya hanya di `components/exam-prep/prep-neon.css` (`.px`).
- Lembar "Semua soal di satu lembar" dan panel "Susun soalmu" DIHAPUS. Gantinya pilihan yang sama dengan pengaturan Ujian Kelas (`prep-choices.tsx`):
  lima layar (Ujian dan Level, Paket Soal, Waktu dan Suara, Bantuan dan Jawaban, Keamanan Ujian) dari SATU komponen `exam/virtual/settings.tsx`.
- Yang diubah berlaku setelah **Simpan**, dan tombol mulai terkunci selama ada perubahan. Ujian, level, dan kelas langsung membuka halamannya karena analisisnya ikut berganti.
- Pilihan "Isi sendiri" kini diisi langsung di layarnya (`ticket.own`), juga di `/exam`. Banyaknya soal dari tautan (`?count=10`) tetap dipakai.
- Analisis, pembahasan soal yang salah, kesiapan ujian, dan pintu Smart Classroom tetap ada. Papan hijaunya diganti kartu ruang Smart Classroom.
- Halaman soal tetap putih, daftar nomor di kertas titik-titik timbul. Semua alat Ruang Belajar tetap ada.
- Layar penuh Ruang Belajar: di komputer bacaan memanjang dengan soal di bawahnya, ditambah tombol "Bacaan layar penuh" (sama dengan aturan 188).
  Tombol itu kini juga menutupi panel atas saat ruangnya tidak layar penuh, di Ruang Belajar dan di ruang ujian.
- Analisis dan pembahasan menghitung semua soal yang bisa diambil tombol Mulai (`_bank` di `exam_prep.py`). Sebelumnya hanya materi yang ditransfer,
  jadi jawaban untuk soal bank lain tidak pernah muncul.

Dijaga `e2e/prep-page.mjs`, `e2e/exam-prep.mjs`, `e2e/exam-setup.mjs`, dan `e2e/study-room.mjs` sampai 360 px.

# Persiapan dengan satu pengaturan

Diminta user 2027-01-01 09:09 WIB: pengaturan yang sama muncul dua kali, di panel pengaturan Smart Exam Room dan di halaman yang terbuka saat ruangnya dimulai. Halaman kedua dihapus, cukup panel pengaturannya.

- Keduanya memakai komponen `Settings` yang sama, jadi tidak ada pilihan yang hilang.
- Tombol "Mulai Persiapan" di `/exam` langsung membuka soal: Ruang Belajar, atau ruang ujian bila jawabannya dibuka di akhir.
- `/exam/prep` tinggal analisis: pola yang masih tertukar, pembahasan soal yang salah, kesiapan ujian, dan pintu Smart Classroom. Kelas dan level analisisnya dipilih di kepalanya. Tombol "Kerjakan soal" kembali ke kartu Persiapan.
- Analisis dibuka dari bawah tombol mulai, dari "Gambaran Ujian", dan dari akhir sesi Ruang Belajar.
- `prepStartHref()` untuk mulai berlatih (My Learning, halaman JLPT dan JFT, Tambah Materi), `prepPageHref()` untuk analisis.

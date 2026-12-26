# 136. My Learning: satu rapor, absensi, dan sertifikat kelulusan

Diminta user 2026-12-26: rapor berkertas titik timbul di paling atas (08.56 sampai 08.58 WIB), sertifikat seperti sekolah bahasa Jepang (09.20 WIB), "jangan di bikin satu satu, integrasikan dengan program apa yang dipilih siswa dan kapan mulai belajar, nilai semuanya terintegrasi, langsung kerjakan" (09.27 WIB), dan panel Absensi yang membuka database absensi (09.31 WIB).

## Halaman
`/my-learning` (`components/my-learning/`), urutannya: rapor, Absensi, belajar hari ini, program dan sertifikat, kemampuan, sebab jawaban salah, kartu hadir, yang mulai dilupakan, menuju ujian, rak belajar. Rapor berupa panel "Tampilkan rapor" (user 10.09 WIB): kertasnya baru tampil setelah panelnya diklik, ringkasan hadir, tugas, kuis, dan simulasi selalu terlihat. Tamu membuka tautan `/rapor/{kode}` dan `/sertifikat/{kode}`.

## Satu rapor untuk semua program
Tidak ada rapor per program. `services/my_learning.py` membaca enrollment siswa (program, level, tanggal mulai) lalu semua jawaban, simulasi, tugas, dan catatan kelas. Program baru otomatis ikut: pelajaran yang dinilai dari `subjects_of()`.

- Tugas = isi Study Planner yang tanggalnya sudah lewat. Kuis dan latihan = sesi selesai yang bukan simulasi. Pertemuan = pelajaran yang ditandai selesai.
- Nilai bulanan: hanamaru dari 80, lingkaran 60 sampai 79, segitiga di bawah 60, mulai dari 10 jawaban.
- Ujian yang masih berjalan tidak ikut dihitung, supaya hasilnya tidak bocor.
- Sebab salah hanya yang bisa dibuktikan dari riwayat: pernah bisa lalu lupa, tidak sempat dijawab, salah lebih dari sekali, baru pertama kali salah.

## Absensi
- Sumbernya jawaban, sesi, catatan kelas, dan tabel `study_presence` (halaman belajar yang terbuka mengirim tanda setiap menit selama dipakai).
- Hadir = ada kegiatan belajar, atau minimal 5 menit di halaman belajar. Jeda lebih dari 30 menit = baris baru.
- Tidak hadir = ada jadwal di Study Planner tetapi tidak ada kegiatan. Hari tanpa jadwal tidak dihitung bolos.
- Panel diklik: tabel hari, tanggal, jam mulai, jam selesai, lama, kegiatan, status, dengan saringan bulan dan status serta unduh CSV. Akun official memilih siswa mana pun, siswa hanya melihat miliknya (dijaga server).

## Sertifikat
Satu lembar 修了証書 (Certificate of Completion). User 2026-12-26 10.08 WIB meminta hanya sertifikat ini yang tampil, jadi surat keterangan lulus dan surat nilai dihapus, jangan dikembalikan. Rincian nilainya ada di rapor. Syarat: semua materi dipelajari, hadir minimal 80%, nilai setiap pelajaran minimal 70 (B, minimal 20 jawaban), tugas minimal 90%, ujian akhir minimal 70% (minimal 20 soal). Angka tugas, ujian, dan materi adalah usulan Claude, ubah di `NEED`.

- Siswa menulis nama katakana sendiri. Isi dibekukan saat terbit, satu sertifikat per enrollment, nomor `MNB-S-tahun-urutan`.
- Selalu tertulis bukan sertifikat resmi JLPT atau JFT, dan MANABI tidak menyebut diri sekolah. Sebelum program selesai, kertas sertifikatnya sudah tampil tetapi keterangannya kosong, tanpa cap dan kode QR (user 10.10 WIB).
- Nama pimpinan dan alamat lembaga belum ada datanya, jadi tidak ditulis.

## Belum dibuat
Ringkasan mingguan lewat email (belum ada layanan pengirim email).

## Tes
`backend/tests/test_my_learning.py`, `e2e/my-learning.mjs` (isi data dengan `python -m scripts.e2e_my_learning`).

# Hasil ujian kelas dan kuis yang ringkas

Diminta user 2027-01-01 07:28 dan 07:29 WIB ("perbaiki halaman hasil ujian yang ada di class exam, karena hasilnya manjang ke bawah").

- Dulu setiap pelajaran punya kartu alasan sendiri yang menumpuk di kolom kanan yang sempit, sementara di bawah lembar jawaban kosong.
- Sekarang **satu pembahasan saja** yang terbuka, di panel lebar di samping lembar jawaban: soal, pilihan, alasan singkat, "Buka pelajaran",
  dan mengulang soal itu. Awalnya jawaban salah pertama yang belum hijau.
- Nomor yang salah berderet di atasnya menurut pelajaran. Menekan nomor di deretan atau di lembar jawaban mengganti isi panel di tempat.
- Nilai dan tombol mengulang satu baris di atas. Lembar jawaban tetap kertas titik-titik dan digulung di dalam kertasnya bila soalnya banyak.
- Ponsel: nilai, nomor yang salah, pembahasan, lalu lembar jawaban.
- Warnanya mengikuti ruang ujian (docs/228), halaman soalnya tetap putih. Layar penuh, furigana, huruf, catatan, dan laporkan soal tetap ada.
- Pulang dari pelajaran selalu ke soal yang sama (`?q=`), tautan lama `?why=` tetap dikenali.

Hasil simulasi JLPT dan JFT belum diubah. Kodenya `class-exam-result.tsx`, gayanya di akhir `neon-room.css` (`.rx-done`).
Dijaga `e2e/exam-return.mjs` dan `e2e/exam-preview.mjs` di 1440 dan 390 px.

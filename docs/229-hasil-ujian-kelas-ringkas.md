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

## Alasan yang cukup detail (user 2027-01-01 07:41 WIB)

Pembahasan soal yang dibuka langsung menampilkan SELURUH alasan yang tersimpan: jawaban benar, arti dan polanya, kenapa pilihan siswa salah, dan petunjuk di kalimatnya, tanpa perlu menekan "Penjelasan lebih dalam". Tidak lagi dipotong menjadi dua kalimat. Isinya tetap hanya dari penjelasan yang tersimpan (aturan 105).

## Lembar jawaban di kanan dan Analisis Hasil Ujian (user 2027-01-01 07:39 sampai 07:45 WIB, "kerjakan semua")

- Lembar jawaban di sebelah KANAN, sama dengan ruang ujiannya. Pembahasannya di kiri.
- Di bawah lembar jawaban ada **Analisis Hasil Ujian** (`result-brief.tsx`): bentuk soal terkuat, yang perlu dilatih dulu, jumlah benar per bentuk soal,
  rata-rata waktu, dan tiga nomor yang paling lama dikerjakan (bisa ditekan). Dihitung dari jawaban siswa, tanpa AI.

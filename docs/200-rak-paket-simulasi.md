# 200. Rak paket simulasi per ujian dan level

Diminta user 2026-12-29 07:45 dan 07:46 WIB ("apakah jika folder lebih dari 2 akan terorganisir seperti rak rak buku yang rapi?", "saya minta lebih terorganisir lagi foldernya"). Melengkapi docs/193 dan docs/198.

## Yang berubah

1. **Daftar paket di Tambah Materi > Semua materi > Paket simulasi** tidak lagi satu daftar panjang. Isinya enam rak tetap dengan urutan Simulasi JFT, lalu Simulasi JLPT N5, N4, N3, N2, N1.
   - Setiap rak bisa dibuka dan ditutup, dan menulis jumlah paket serta jumlah soalnya.
   - Hanya rak pertama yang berisi yang terbuka saat halaman dibuka.
   - Rak kosong tetap terlihat dan menulis nama paket yang diterimanya (`JLPT.N4.Simulasi.0001` dan seterusnya), supaya akun official tahu nama yang benar sebelum mengunggah.
   - Isi rak yang panjang digulung di dalam raknya (`mnb-scroll`), halamannya tidak memanjang.
2. **Server** (`exam_pack.listed`) mengirim `exam` dan `level` setiap paket. Raknya dibaca dari nama paket dengan cara yang sama dengan `exam_program`: memuat JFT = rak JFT, selain itu JLPT di level koleksinya. Halaman tidak menebak rak sendiri.
3. **Folder audio di Media Library**: audio paket JLPT sekarang berada di satu folder induk `JLPT-choukai-Simulasi` yang berisi folder per level (`JLPT-N4-choukai-Simulasi` dan seterusnya), jadi Media Library tidak dipenuhi lima folder sejajar. Folder JFT `JFT-choukai-Simulasi` tidak berubah (aturan 161).

## Yang tidak berubah

- Satu pintu unggah dan tombol Ganti isi paket (aturan 165). Penggantian tetap mencocokkan paket dari namanya di dalam ZIP, jadi ZIP N1 hanya menyentuh paket N1.
- Rak Question Bank ("Simulasi" untuk JFT, "Simulasi N4" untuk JLPT) dan daftar paket di Smart Exam Room.
- Isi soal, kunci, gambar, dan audio tidak ada di repo.

## Uji

- `tests/test_exam_pack.py`: daftar paket membawa `exam` dan `level`, folder audio JLPT bersarang.
- `e2e/exam-pack.mjs` di 1440, 390, 360 px: enam rak berurutan, hanya rak pertama yang berisi terbuka, rak terbuka saat ditekan, tanpa geser samping.

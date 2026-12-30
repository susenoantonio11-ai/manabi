# 209. Persiapan & Simulasi Ujian JLPT: buku ujian di bagian atas

Diminta user 2026-12-30 16:27 WIB ("designnya harus sama dengan introduce dan grammer"), disetujui 16:41 WIB dengan satu perubahan
(bagian "Level mana yang kamu tuju?" dihapus), disuruh pasang 16:43 WIB. Pukul 16:44 WIB: halaman lama dihapus total dan halaman ini
menjadi penggantinya. Menggantikan docs/109 untuk `/course/jlpt`.

## Yang berubah

- Halamannya sekarang `components/course/jlpt-program.tsx` (gaya `jlpt-program.css`, teks tiga bahasa `jlpt-text.ts`), latar kuning dan
  judul kuas yang sama dengan Introduce to Japanese, Grammar Master Class, dan halaman JFT. `jlpt-learning-hub.tsx` dan
  `lib/jlpt-landing.ts` dihapus.
- Lima kotak level 始 歩 登 望 頂, kemampuan dan enam bekal per level, lingkaran nilai, dan janji belajar lama tidak ada lagi.
- Bagian Smart Exam Room dengan videonya dihapus dari halaman ini, jadi komponen `landing/exam-room.tsx` tidak dipakai di mana pun dan
  ikut dihapus. Tempat video `jlpt-demo` dihapus dari Kelola Video, video yang pernah diunggah tetap tersimpan.

## Buku ujian

`jlpt-exam-book.tsx`: kertas soal 問題用紙 di kiri dan lembar jawaban 解答用紙 di kanan, lima lembar dari N5 sampai N1 yang dibalik
sendiri dan selalu bisa dijeda. Tiga jawaban dihitamkan di lembar jawaban sesuai soalnya. Semua soalnya ditulis MANABI, bukan soal resmi.
Ukuran dan letaknya sama dengan docs/191: tepinya 2 cm (76px) dari kanan layar. Ponsel menampilkan kertas soalnya saja. Bukunya diam bila
tidak terlihat atau perangkat meminta gerakan dikurangi.

## Isi di bawahnya

- Susunan ujian: lama ujian, setiap kertas, dan setiap 問題 dengan jumlah soalnya, dari `PAPERS` di `exam-format.ts` (sama dengan
  simulasi). Ponsel menampilkan satu kertas, dipilih lewat tombol.
- Dua syarat lulus: nilai setiap bagian bisa digeser, garis merah adalah batasnya. Batas total sama dengan `PASS_TOTAL` di
  `mock_blueprint.py`, batas bagian 19 dari 60 (N5 dan N4: 38 dari 120 dan 19 dari 60).
- Urutan belajar: kosakata, kanji, tata bahasa, membaca, mendengar. Hanya tautan ke kelas yang sudah ada (`prepClassHref`) dan ke
  halaman persiapan (`prepPageHref`), tidak ada materi yang dibuat lagi di sini.
- Simulasi: tiga aturan, tombol ke kartu ujian (`examSetupHref`), dan hasil simulasi JLPT terakhir milik siswa. Belum ada = contoh yang
  ditandai "Contoh hasil". Angkanya persentase jawaban benar, bukan nilai JLPT resmi.
- Satu papan hijau: tujuan belajar, disimpan di perangkat.

Level dipilih lewat tombol N5 sampai N1 di bagian susunan dan urutan. Level awal = level target siswa dari `GET /jlpt/overview`, gagal
dimuat = N5. API itu tetap ada.

## Yang belum

Lama ujian dan jumlah soal per 問題 mengikuti yang sudah dipakai simulasi MANABI. Saat dikerjakan, jlpt.jp sedang maintenance, jadi belum
dicocokkan ulang dengan situs resminya.

Tes: `e2e/jlpt-program.mjs` (1920 sampai 360 px, tiga bahasa). `e2e/jlpt-hub.mjs` dan `e2e/exam-room-section.mjs` dihapus.

# 197. Persiapan & Simulasi Ujian JFT: buku ujian di bagian atas

Diminta user 2026-12-29 05:39 WIB, konsep buku ujian campuran 05:59 WIB, disetujui dan disuruh pasang 06:09 WIB. Menggantikan tampilan docs/110
untuk `/course/jft`.

## Yang berubah

- Halamannya sekarang `components/course/jft-program.tsx` (gaya `jft-program.css`, teks tiga bahasa `jft-text.ts`), latar kuning dan judul
  kuas yang sama dengan Introduce to Japanese dan Grammar Master Class. `jft-hub.tsx` dihapus.
- "Satu hari di Jepang", bagian Smart Exam Room dengan videonya, dan janji belajar tidak ada lagi di halaman ini. Video Smart Exam Room
  tetap ada di `/course/jlpt`. Tempat video `jft-demo` dihapus dari Kelola Video, videonya yang pernah diunggah tetap tersimpan.

## Buku ujian

`jft-exam-book.tsx`, empat lembar yang dibalik sendiri dan selalu bisa dijeda:

1. gambar dan kosakata
2. kanji, lalu percakapan dan ungkapan
3. choukai
4. dokkai

Susunannya dari user. Percakapan (会話と表現) ditambahkan di lembar 2 karena termasuk empat bagian ujian JFT-Basic. Lingkaran merah menandai
jawabannya. Semua soal, denah, dan tabelnya buatan MANABI, tidak diambil dari buku atau ujian resmi, dan berbeda dari contoh soal di bawahnya.
Ukuran dan letaknya sama dengan docs/191: tepinya 2 cm (76px) dari kanan layar, ponsel menampilkan satu halaman bergantian. Bukunya diam bila
tidak terlihat atau perangkat meminta gerakan dikurangi.

## Isi di bawahnya

- Garis nilai 10 sampai 250 dengan tiga level A1, A2.1, A2.2, diringkas dari situs resmi Japan Foundation.
- Empat bagian ujian, satu contoh soal per bagian (`jft-samples.ts`), dengan tautan ke lima kelas JFT dan latihannya.
- Peta 60 pertemuan buku persiapan (docs/192), judulnya hanya dari `curriculum-data.ts`.
- Simulasi: aturannya, lalu persentase benar per bagian dari simulasi JFT terakhir milik siswa dan tiga langkah belajar. Belum ada simulasi =
  contoh yang ditandai "Contoh hasil". Nilai resmi tidak pernah ditebak.
- Kalimat pertama di tempat kerja di satu papan hijau, pilihannya diingat di perangkat.

Dijaga `e2e/jft-program.mjs` sampai 360 px.

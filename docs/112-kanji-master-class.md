# Kanji Master Class (docs/112)

Desain disetujui user 2026-12-25 10:24 WIB ("setuju, kerjakan"). Sebelumnya user meminta kartu Kanji Practice dihilangkan (10:03), panel masuk Smart Classroom (10:14), dan hanya satu papan hijau di halaman (10:20).

## Halaman `/kanji`
| Bagian | Isi | Sumber data |
|---|---|---|
| Panel Smart Classroom | Satu-satunya papan hijau, tombol Masuk Smart Classroom dan pelajaran berikutnya | `/kanji-library/modules` dan status siswa |
| Satu akar, banyak kanji | Lima akar (木 水 日 心 言), masing-masing lima kanji, akarnya berwarna, goresan bergerak | KanjiVG, asal-usul diringkas dari Wiktionary (`kanji-master-data.ts`) |
| Berita yang sama, makin terbaca | Satu paragraf berita, kanji di atas level yang dipilih ditutup | Wikinews Jepang (CC BY 4.0), perkiraan level Waller |
| Belajar dan latihan di satu kelas | Contoh nyata dengan 休: lima langkah belajar dan empat latihan, tanpa papan | `kanji-master-room.tsx` |
| Lupa itu wajar, tinggal diulang | Pertemuan sekarang dan kanji yang perlu diulang | data siswa, kosong = ditulis jujur |
| Berapa kanji sehari | Target dan jumlah per hari menghasilkan tanggal selesai | hitungan di perangkat, diteruskan ke Study Planner |

Soal contoh di halaman ini buatan MANABI dan ditandai contoh. Teks tiga bahasa di `kanji-master-text.ts`. Daftar modul tidak ada di halaman ini, tetap di dashboard kelas (docs/71).

## Kanji Practice pindah ke Smart Classroom
- Halaman `/kanji/practice` dihapus. Alamatnya dialihkan ke `/kanji/learn?tab=practice&drill=exam`, level ikut terbawa.
- Tab Latihan berisi Soal JLPT dan JFT, Kuis, Flashcard, dan Menulis, sama di halaman kelas dan di ruang Smart Classroom.
- Soal JLPT dan JFT (`kanji-exam-drill.tsx`) memakai Learning Materials kategori `kanji`, N5 sampai N1 dan JFT. Kunci dan pembahasan tampil setelah menjawab, jawaban tersimpan dan bisa dilanjutkan, belum ada materi = ditulis jujur.
- Sesi soal dipakai bersama Grammar Practice lewat `components/class/use-material-session.ts`.
- `?room=board` dan `?room=practice` langsung membuka ruang Smart Classroom. Keluar dari ruang menghapus tanda itu dari alamat.
- Tautan ke soal kanji selalu lewat `kanjiExamHref()` (`lib/practice-links.ts`).

Tes: `e2e/kanji-master.mjs`, `e2e/kanji-ecosystem.mjs`, `e2e/kanji-classroom.mjs`, `e2e/removed-pages.mjs`.

# 113. Grammar Master Class

Permintaan user 2026-12-25 11:10 WIB: program Grammar dibuat sama seperti Kanji dan dinamai "Grammar Master Class", dan
bagian Grammar Practice dihilangkan. Desain disetujui 11:21 WIB ("setuju, kerjakan").

## Halaman `/grammar`

| Bagian | Isi | Data |
| --- | --- | --- |
| Panel masuk | Satu-satunya papan hijau, tombol Masuk Smart Classroom, pola berikutnya | Status pola siswa |
| Satu bentuk, banyak kalimat | 5 kata kerja x 5 bentuk x 5 pola | Kalimat buatan MANABI |
| Satu maksud, lima cara bicara | から, ので, せいで, につき, ゆえに | Kalimat buatan MANABI |
| Belajar dan latihan di satu kelas | Contoh 〜てはいけません, sembilan kegiatan | Contoh, ditandai contoh |
| Pola mirip | Modul sekarang dan pola yang perlu diulang | Status pola siswa, `similar` dari pola |
| Tanggal selesai | Target level dan pola per hari, diteruskan ke Study Planner | Daftar pola docs/80 dikurangi pola yang dipahami |

"Perlu diulang" (`isDue`) = status `learning` dan belum dipelajari hari ini.

## Tab Latihan di `/grammar/learn`

`?drill=exam|form|pattern|flashcard`. Tanpa `drill`: Drill pola bila polanya punya soal terhubung, selain itu Kuis bentuk.

- `exam`: Soal JLPT dan JFT dari Learning Materials, komponen bersama `class/material-exam-drill.tsx` (juga dipakai Kanji).
  Level soal disimpan di `?exam=`, supaya pola yang sedang dipelajari tidak berpindah level.
- `form`: Kuis bentuk, 10 soal て, ない, た, ます dari aturan (`grammar-forms.ts`), tanpa AI, tidak mengubah status belajar.
- `pattern`: soal Question Bank yang terhubung ke pola.
- `flashcard`: `?source=review|level|favorite`. Lupa dan Sulit = `learning`, Ingat = `familiar`, Mudah = `mastered`.

`?room=board` dan `?room=practice` langsung membuka ruang Smart Classroom. Cari pola, favorit, progres per level, dan akses
cepat pindah ke dashboard kelas (`grammar-pattern-center.tsx`).

## Alamat lama

`/grammar/practice` dialihkan ke `/grammar/learn?tab=practice&drill=exam` (level terbawa, termasuk `jft`). `/grammar?id=` dan
`/grammar?focus=` dialihkan ke pola itu di kelas.

## Batas yang diketahui

Per 2026-12-25 situs live punya 39 pola bermateri (N5 3, N4 21, N3 3, N2 2, N1 10) dan 34 soal grammar, semuanya N1. Level lain
menampilkan status kosong sampai admin menambah materi. Hitungan tanggal memakai daftar nama 511 pola, jadi disebut perkiraan.

Tes: `e2e/grammar-master.mjs` (halaman dan latihan), `e2e/grammar-ecosystem.mjs` (kelas).

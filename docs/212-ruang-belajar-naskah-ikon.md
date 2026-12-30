# 212. Ruang Belajar: naskah hanya lewat lambangnya, kolom kanan ramping

Diminta user 2026-12-30 20:03 sampai 20:15 WIB, sesudah Exam Room ramping (docs/211) tayang.

## Yang berubah

1. **Naskah audio tidak terbuka sendiri.** Dulu sesudah soal mendengar dijawab (benar atau salah) naskahnya langsung tampil di atas soal. Sekarang naskah hanya tampil saat lambang Naskah atau Arti ditekan, sebelum dan sesudah dijawab. Empat lambang (Dengar dulu, Kata kunci, Naskah, Arti) tetap terlihat sesudah dijawab dan semuanya terbuka.
2. **Kata kunci.** Bisa ditekan begitu audionya diputar, dan terbuka sendiri saat audio selesai satu kali. Naskah tetap sesudah dua kali dengar. Lambang yang masih terkunci tidak lagi diam: ditekan = keterangan syaratnya muncul.
3. **Terjemahan satu lambang.** Togel bertulisan "Terjemahan" dihapus. Di soal mendengar dipakai lambang Arti: sebelum dua kali dengar ia menerjemahkan pertanyaan dan pilihan, sesudahnya juga naskahnya. Di kelas lain lambang yang sama ada di samping ikon bahasa (`study-translate`). Fiturnya tidak berkurang.
4. **Pilihan suara** perempuan dan laki-laki menjadi satu lambang 女 / 男 yang ditekan untuk berganti, di Ruang Belajar dan di pembahasan soal salah halaman Persiapan. Suaranya tetap suara server (aturan 153).
5. **Kolom kanan** (catatan nomor, Kamus, Tanya Sensei, Catatan, papan hijau) 280 px, tab kapsul, kartu kamus ringkas, tanpa bingkai. Ponsel tombol tetap 40 px.

## Kode

- `frontend/src/components/study-room/study-question.tsx` (`spokenText`, `locked`, `scriptOpen`, `fetchScript`)
- `frontend/src/components/study-room/study-room.css`, `study-text.ts` (`ladderWait`)
- `frontend/src/components/exam-prep/prep-misses.tsx`
- Dijaga `e2e/study-room.mjs` dan `e2e/prep-page.mjs` sampai 360 px.

# 253. Halaman utama Reading Master Class

Diminta user 2027-01-02 17:59 WIB, rancangan revisi 4 disuruh kerjakan 18:19 WIB. Menggantikan pintu yang langsung mengarahkan di docs/160 untuk `/practice/reading`.

## Isi halaman

1. **Lima kertas**: jadwal sampah N5, kartu paket N4, kertas obat N3, email kantor N2, koran tegak N1. Siswa menekan baris yang menjawab. Yang benar dilingkari merah, yang salah ditulis salah beserta arti barisnya.
2. **Satu bacaan, lima langkah**: 読む, ことば, 指示語, 順番, 要点 dengan satu cerita N4 (`n4-3`). Panah dari それ ke かさ muncul setelah dijawab. Ada furigana, arti per kalimat, dan Dengar.
3. **Satu lembar koran** berisi awal lima berita asli dari rak Artikel & Bacaan, teksnya tidak diubah.
4. **Contoh soal** N5 sampai N1 dan JFT, buatan MANABI, alasannya tampil setelah dijawab.
5. **Satu kelas**: isi dan harga dari `program_packages`, belum ada = "Harga segera diumumkan".

## Keputusan user

- Buku 読解 tidak ditampilkan karena buku N4 sampai N1 belum ada (18:08 WIB).
- Latar layar pertama sekitar 10% lebih biru (18:08 WIB) dan layoutnya ramping (18:09 WIB).
- Koran digambar ulang menjadi satu lembar (18:14 WIB), bagian jembatan dihapus (18:18 WIB).

## Kode

- `frontend/src/components/landing/reading/`. Teks bacaan, pertanyaan, dan soalnya diambil dari data kelasnya (`reading-lessons.ts`, `reading-master-data.ts`, `reading-master-text.ts`), di sini hanya ditambah cara baca.
- Di luar shell aplikasi seperti `/practice/choukai`, kerangkanya `landing-frame.tsx`. Masuk `STANDALONE` di `lib/class-doors.ts`.
- Tautan yang membawa level atau isi (`/practice/reading?level=3`) tetap langsung ke ruang kelas.
- Lembar korannya diukur di peramban (`news-sheet.tsx`): judul dikecilkan sampai muat, lebar isinya dibulatkan ke baris penuh.
- Ikut dibetulkan: pita pengumuman kembali menampilkan kartu yang perlu diulang (kode pemberitahuannya sudah berganti menjadi `due-kanji` dan `due-vocabulary`).

## Uji

`e2e/reading-landing.mjs` (juga bisa diarahkan ke situs asli dengan `BASE_URL`), `e2e/class-entry.mjs`, `e2e/guest-room.mjs`, `e2e/top-menu.mjs`.

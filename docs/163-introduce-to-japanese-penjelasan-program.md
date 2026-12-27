# 163. Introduce to Japanese: halaman penjelasan program

Desain disetujui user 2026-12-27 20:57 WIB, dengan tiga pesan: shinkansennya dihapus, langsung dikerjakan, dan halaman lama dihapus.
Menggantikan isi `/course/introduce-to-japanese` di docs/117 dan alur halaman depan kelasnya di docs/121, docs/154, dan docs/160.

## Halamannya

`/course/introduce-to-japanese` (`components/intro/intro-explain.tsx`, `.css`, `-text.ts`, tiga bahasa), terbuka untuk tamu. Warna dan judul kuasnya sama
dengan beranda. Urutannya:

1. Papan nama stasiun di kota kuning. Empat tahap (ね Akar, め Tunas, は Daun, はさき Ujung daun) bisa ditekan. **Tanpa kereta dan tanpa garis bergerak.**
2. Tujuan program dan siapa mulai dari mana.
3. Kurikulum 13 minggu. Minggu yang ditekan memperlihatkan target setiap harinya.
4. Empat gerbang dengan syarat lulusnya, dan catatan bahwa itu ketentuan MANABI.
5. Enam sesi dalam satu hari belajar.
6. Bukunya, dengan tautan ke `/about/kurikulum`.
7. Papan hijau dengan huruf あ yang ditulis, foto Sensei, dan tombol yang sama.

Nama tahap, minggu, sesi, gerbang, judul hari, dan semua angka diambil dari `components/about/curriculum-data.ts` dan `curriculum-text.ts`, jadi
selalu sama dengan halaman Kurikulum. Kalimat contoh di papan stasiun ditulis untuk halaman ini. Isi buku tetap tidak ada di repo (docs/139).

## Tombol "Lihat program Introduce to Japanese"

| Pengunjung | Tujuan |
| --- | --- |
| Siswa dengan program aktif dan akun official | Ruang Smart Classroom, di pelajaran berikutnya |
| Tamu dan akun tanpa program aktif | Ruang yang sama, hanya materi contohnya (docs/166) |

Siapa pengunjungnya dihitung `useVisitor()` (`components/portal/student-session.tsx`), dipakai juga oleh pintu lima kelas. Yang terbuka hanya alamat
halaman ini dan ruangnya (`isOpenPage`), sedangkan isi ruangnya dijaga server.

## Kelasnya langsung ke ruang

`/course/introduce-to-japanese/class` tidak lagi punya halaman depan. `useRoomStart` membuka pelajaran sesudah yang terakhir selesai. Urutannya tidak
melompat ke pelajaran lain yang punya video, karena huruf dipelajari berurutan. Pelajaran yang punya video atau papan bersuara dibuka di Pembahasan.

| Dulu di halaman lama atau halaman depan | Sekarang |
| --- | --- |
| Nama dalam katakana, jalan delapan toko, huruf kembar, hitungan tanggal selesai | Tab Materi, satu per satu lewat empat tombol (`intro-extras.tsx`) |
| Buku catatan, riwayat, tujuan mingguan | Tab Catatan |
| Waktu belajar dan video panduan | Pengaturan di ruang |
| Contoh papan dan contoh latihan | Dihapus, yang asli ada di ruangnya |

## Tes

- `e2e/introduce-program.mjs`: halaman dan tombolnya untuk tamu, akun tanpa program, siswa, dan akun official, tiga bahasa, 1920 sampai 360 px.
- `e2e/introduce-master.mjs`: empat bekal huruf di tab Materi, papan, dan latihan. `e2e/introduce-book.mjs`: isi buku di ruangnya.

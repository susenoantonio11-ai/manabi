# 164. Grammar Master Class: halaman penjelasan program

Diminta user 2026-12-27 21:35 WIB dengan konsep yang sama seperti docs/163, desainnya disetujui 21:45 WIB ("kerjakan"). Pesannya: ukuran jangan
terlalu besar, jangan terlalu berdekatan, dan jangan terlalu berkesan AI.

## Siapa yang melihatnya

Semua orang melihatnya dulu di `/grammar`, juga siswa dan akun official (dipilih user 2026-12-27 21:52 WIB).

| Pengunjung | Tombol "Lihat program Grammar Master Class" |
| --- | --- |
| Siswa dengan program aktif dan akun official | Langsung ke ruang kelas `/grammar/learn`, di pelajaran berikutnya |
| Tamu dan akun tanpa program aktif | `/smart-classroom` |

Tautan yang menunjuk level atau isi tertentu, mis. `/grammar?level=3` dari halaman JLPT, tetap langsung ke ruangnya untuk siswa dan akun official.
Keputusannya hanya di `doorTarget()` (`lib/class-doors.ts`): `null` berarti tetap di alamat itu dan anak `ClassDoor` ditampilkan. Kelas lain yang
nanti punya halaman penjelasan cukup ditambahkan ke `EXPLAINED` dan dikirim sebagai anak `ClassDoor`.

Tujuan tombolnya untuk tamu ditentukan satu fungsi, `enterHref()`, dipakai juga oleh halaman Introduce to Japanese dan pintu kelas lain. Rencana user
(2026-12-27 19:06 dan 21:59 WIB): nanti dua materi terbuka untuk semua orang supaya mereka bisa melihat programnya di ruang kelas. Belum dibuka.

## Isinya

`components/grammar/grammar-explain.tsx`, `.css`, `-text.ts`, tiga bahasa. Dasar gayanya `.ix` dari halaman Introduce to Japanese.

1. Papan di kota kuning: satu kejadian, empat pola (ので, せいで, ばかりに, ゆえに). Tanpa animasi.
2. Tujuan dan siapa mulai dari mana. Buku tata bahasa N5 belum ada, jadi pemula diarahkan ke Introduce to Japanese.
3. Empat buku dan yang bisa dilakukan setelahnya. Sampulnya membuka `/about/kurikulum#bunpou-n4` sampai `n1`.
4. Kurikulum 55 minggu. Minggu yang ditekan memperlihatkan polanya.
5. Satu pertemuan dua jam, dengan satu soal contoh yang bisa dijawab.
6. Empat gerbang setiap level, dengan catatan bahwa batasnya ukuran MANABI, bukan perkiraan nilai JLPT dan bukan jaminan lulus.
7. Papan hijau dengan rumus ので, foto Sensei, dan tombol yang sama.

Jumlah pola, minggu, soal, nama pola, dan pertemuan gerbang diambil dari `components/about/curriculum-data.ts`. Kalimat contohnya ditulis untuk
halaman ini, isi buku tetap tidak ada di repo (docs/144). Judul minggu dan arti pola berbahasa Indonesia seperti bukunya, dan itu ditulis di
tampilan Inggris dan Jepang.

## Tes

`e2e/grammar-program.mjs`: tamu, akun tanpa program, siswa, dan akun official, tiga bahasa, 1920 sampai 360 px. `e2e/class-entry.mjs` disesuaikan.

# 166. Tamu masuk ke ruang kelas dengan dua materi contoh

Diminta user 2026-12-27 21:59 sampai 22:03 WIB: tamu juga dibawa ke halaman classroom, dan dua materi terbuka untuk semua orang sebagai contoh.
Tombol masuk Grammar untuk siswa diminta user 22:21 WIB.

## Siapa masuk lewat mana

| Pengunjung | Grammar dan Introduce to Japanese | Vocabulary, Kanji, Reading, Daily Conversation |
| --- | --- | --- |
| Siswa dan akun official | Halaman penjelasan program, lalu tombolnya ke ruang kelas | Langsung ke ruang kelas |
| Tamu dan akun tanpa program aktif | Halaman penjelasan program, lalu tombolnya ke ruang kelas | Langsung ke ruang kelas |

Di ruang kelas, tamu mendapat **dua materi pertama di setiap level** (tanda "Contoh"). Materi lainnya terlihat namanya di roadmap dengan gembok, dan
isinya diganti ajakan mendaftar atau memilih program. Daily Conversation N5 dan N3 sampai N1 baru punya satu percakapan per level, jadi hanya itu
contohnya.

## Tombol di halaman Grammar Master Class

| Pengunjung | Tulisan tombol |
| --- | --- |
| Tamu, akun tanpa program Grammar, akun official | Lihat program Grammar Master Class |
| Siswa yang programnya memuat Grammar, belum pernah membuka kelasnya | Start learning |
| Siswa yang sama, sudah pernah membuka kelasnya | Lanjutkan belajar |

Belum ada program yang bernama Grammar di Pilih Program. Yang memuat pelajaran Grammar sekarang program JLPT dan JFT (`subjects_of()` di
`services/my_learning.py`), dan program Grammar sendiri akan ikut dikenali begitu dibuat. Kelas yang pernah dibuka dicatat di tabel `class_starts`
lewat kabar kehadiran yang sudah ada (`POST /my-learning/presence` dengan `course`). Tombolnya membaca `GET /my-learning/classes/grammar`.

## Yang dibuka dan yang tetap tertutup

Penjaganya server (`services/free_lessons.py`, `Viewer` di `api/deps.py`), bukan tampilan. Isi materi terkunci tidak pernah dikirim, jawabannya 403
`lesson_locked`.

- Terbuka: papan, video Sensei atau papan bersuara, subtitle dan sulih suara yang sudah jadi, suara, furigana, dan goresan kanji di materi contoh.
- Tertutup: semua yang memakai jatah AI atau saldo, isi buku kurikulum, Question Bank, tab Latihan, Materi, dan Catatan, chat, Kamus, Peserta, Tugas,
  serta Favorit. Tidak ada data tamu yang disimpan di server.
- Daftar endpoint yang boleh dibuka tamu dijaga `tests/test_free_lessons.py`. Endpoint baru tidak ikut terbuka sebelum ditambahkan di sana.
- Banyaknya materi contoh hanya di `PER_LEVEL`. Pelajaran yang isinya ada di frontend (Reading, Daily Conversation, huruf) didaftar di `LESSONS`, dan
  urutannya dicocokkan `e2e/guest-room.mjs`.
- Siswa yang sesinya berakhir tetap mencoba memperbarui sesinya dulu, tidak langsung dianggap tamu.

## Tes

`tests/test_free_lessons.py`, `tests/test_my_learning.py`, `e2e/guest-room.mjs` (enam kelas sebagai tamu dan akun tanpa program, tiga bahasa, 1440
sampai 360 px), `e2e/grammar-program.mjs` (tulisan tombolnya), `e2e/introduce-program.mjs`, `e2e/class-entry.mjs`.

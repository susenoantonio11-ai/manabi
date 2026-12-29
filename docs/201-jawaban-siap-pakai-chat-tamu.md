# 201. Jawaban siap pakai untuk tamu di chat マナビ先生

Permintaan user 2026-12-29 07:55 WIB: chat tidak boleh memakan banyak token, jadi dibuatkan template pertanyaan dan jawaban tanpa AI.

## Yang berubah
- Tamu (belum masuk) TIDAK PERNAH memanggil AI di chat mengambang. Jawabannya dari `backend/app/ai/guide_templates.py`: 44 topik, masing-masing dalam bahasa Indonesia, Inggris, dan Jepang.
- Akun yang sudah masuk tetap dijawab AI dengan batas per akun, belum diubah.
- Pertanyaan yang diketik dicocokkan lewat kata kuncinya (`find`): akhiran (biayanya), salah ketik kecil, dan bahasa sehari-hari ikut dikenali. Frasa dengan kata lebih banyak lebih kuat.
- Belum ada jawabannya = ditulis jujur, dengan empat pertanyaan lain dan tautan Masuk. Tidak pernah diteruskan ke AI.
- Setiap jawaban diikuti pertanyaan lain yang bisa ditekan. Halaman menulis bahwa jawabannya disiapkan, bukan dari AI.
- Harga tetap dihitung server dari `program_packages`, tidak ditulis di template.

## Batas pemakaian
- Batas 40 per alamat IP dan 400 per hari untuk tamu (docs/124) dihapus, karena tamu tidak lagi memakai AI. `AI_GUEST_DAILY_LIMIT_*` di server tidak dibaca lagi.
- Batas per menit per alamat IP menjadi 30 (dulu 8), supaya satu kelas dengan satu WiFi tidak terhalang.
- `GET /site/sensei` untuk tamu selalu aktif walau AI mati, dan `ai` memberi tahu siapa yang menjawab.

## Menambah pertanyaan
Tambah satu `Topic` di `guide_templates.py`: pertanyaan, jawaban tiga bahasa, kata pencocok, tautan halaman, dan pertanyaan lanjutannya. Alur atau fitur situs berubah = ubah `FACTS` di `site_guide.py` dan jawabannya di sini. Contoh kalimat orang ditambahkan ke `test_guest_wording`.

Tes: `backend/tests/test_site_guide.py`, `e2e/sensei-float.mjs`.

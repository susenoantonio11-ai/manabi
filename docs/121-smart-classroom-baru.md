# 121. Smart Classroom baru

Desain disetujui user 2026-12-25 18:00 WIB ("sempurna! kerjakan perubahannya. serta ubah juga semua design papan tulis yang sudah dibuat sekarang di semua halaman tanpa terkecuali. kemudian hapus tampilan lama smart class room"). Kanvas: https://claude.ai/artifact/HnW4PJkAMgjGYMufWbAWfe

Konsep: satu pelajaran utuh seperti kelas di Jepang, mulai dari tujuan di papan dan selesai dengan catatan di buku.

## Halaman depan (`class-front.tsx`)
- Judul, pemilih kelas, papan pembuka berisi pelajaran berikutnya, tujuannya, dan nama siswa sebagai 日直 di pinggir papan.
- Satu baris alat: Peserta, Chat, Kamus, Tugas. Tambah Materi hanya untuk akun official.
- Jam 10, 25, atau 45 menit. Pembagian waktunya diteruskan ke ruang sebagai hitungan mundur.
- Buku catatan, sisa pertemuan modul, dan hitungan tanggal selesai yang mengisi Study Planner. Bagian bawah = `HomeFooter`.

## Ruang (`class-room.tsx`, `class-board.tsx`)
- Lima tab: Smartboard, Pembahasan, Latihan, Materi, Catatan. Tab lama (Class, Slide, Materi) menjadi pilihan di dalam tab Materi.
- Smartboard berjalan lima langkah: めあて, 形, 場面, 練習, まとめ. Papan interaktif tiap kelas dan papan Pembahasan ada di langkah 形.
- Roadmap di kiri papan, bisa disembunyikan, daftarnya bergulir di dalam panel. Di ponsel dibuka lewat tombol.
- Team Sensei pindah ke panel Chat, jawabannya bisa ditulis ke papan. Tidak ada tampilan chat permanen.
- Tautan langsung ke materi membuka ruang di Smartboard. `tab=class`, `slide`, `material`, dan `practice` tetap berlaku. Pelajaran yang baru selesai dilepas dari alamat saat keluar, supaya halaman depan menawarkan pelajaran sesudahnya.

## Kamus (`class-dictionary.tsx`, `services/dictionary.py`)
- Menggantikan alat Materi yang dobel dengan tab Materi. Lambangnya あ/A berwarna.
- Kata dan arti Inggris dari JMdict. Arti bahasa lain memakai Vocabulary, sisanya diterjemahkan AI sekali, disimpan di `dictionary_glosses`, dan ditandai terjemahan AI. Arti Jerman, Prancis, Belanda, dan lainnya di JMdict punya hak cipta terpisah, jadi tidak dipakai.
- Kata yang tertulis di papan tampil otomatis. Kata kana di Introduce to Japanese dipilih menurut arti pelajarannya (`words` di `VirtualLesson`), misalnya あめ = 雨.

## Catatan (`class-notes.tsx`, tabel `class_notes`)
Isi papan, kalimat siswa, dan jawaban yang masih salah disimpan di server per pelajaran.

## Papan
Bingkai kayu terang tipis (`public/classroom/frame.webp`), hijaunya tetap hijau semula. Satu aturan `.avr-chalk, .avc-chalk .srd-text` di `globals.css` untuk semua halaman. Unduhan video dengan papan dibuat ulang otomatis (`FILM = 2`).

## Tes
`e2e/class-dashboard.mjs` (halaman depan, lima langkah, Kamus, catatan), tes setiap kelas, `backend/tests/test_class_tools.py`. Video panduan direkam ulang dengan `e2e/record-classroom-guide.mjs`.

## Perbaikan 2026-12-25 19:35 WIB (user)

- Alat kanan di dalam ruang (Peserta, Chat, Kamus, Tugas) kira-kira 1 cm, 40 px, hanya lambang. Namanya muncul saat disorot, dan selalu tertulis di ponsel karena tidak ada sorotan. Papan memakai ruang yang tersisa.
- Roadmap tidak lagi berwarna merah muda. Warnanya mengikuti papan: krem kertas untuk modul yang dibuka, kuning kapur untuk pelajaran sekarang (sama dengan langkah めあて yang aktif), dan hijau papan untuk tanda serta progres.
- Papan poin yang isinya banyak dikecilkan sampai benar-benar muat (`useFit`), jadi judulnya tidak lagi terpotong bingkai atas.

## Masuk selalu lewat halaman depan (user 2026-12-25 20:07 WIB)

- Semua tombol "Masuk Smart Classroom" di halaman program, juga "Lanjutkan" dan "Masuk kelas N5" sampai "N1", membuka halaman depan kelasnya dulu lewat `classFrontHref()` (`lib/practice-links.ts`). Pelajaran yang disarankan ikut terbawa ke papan pembuka, dan siswa masuk ke ruang dari sana.
- Tautan yang menunjuk satu isi (satu kanji, pola, kata, bacaan, atau latihan) tetap langsung membukanya.

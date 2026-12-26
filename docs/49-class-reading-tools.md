# 49. Alat kelas: roadmap scroll, Slide reader, Comprehensive Explanation, Favorit, Chat panel (2026-12-20)

Permintaan user 2026-12-20 (aturan tetap, CLAUDE.md 16 sampai 21). Semua lewat komponen bersama, jadi berlaku di setiap halaman kelas (Dokkai Practice, Dokkai Articles & Reading, Introduce to Japanese, kelas JFT).

## Roadmap Kelas
- `ClassShell` membungkus isi roadmap di `.mcl-roadmap-body` (scroll di dalam kartu). Kartu sticky setinggi layar.
- Grup submateri bisa dibuka/tutup (`.mcl-group-toggle`), default hanya grup yang sedang dipelajari yang terbuka.

## Tab Slide (`components/class/slide-reader.tsx`)
- Furigana: POST `/api/v1/study/reader {text}` memecah teks per kalimat dan memberi bacaan hiragana tiap token (SudachiPy, tanpa AI).
- Audio reader: Web Speech API di browser (gratis, tanpa server, tanpa biaya API). Pilihan suara perempuan/laki-laki dari suara Jepang di perangkat. Tidak ada suara laki-laki = suara ditiru dengan nada rendah dan UI memberi tahu. Kalimat yang dibaca ditandai, klik dua kali kalimat untuk membaca dari situ.
- Terjemahan: POST `/study/reader {text, translate:true, lang}`. Teks Jepang tetap, terjemahan di bawah tiap kalimat. Hasil AI disimpan permanen untuk semua siswa (docs/135).
- Comprehensive Explanation: POST `/study/explain {text, question_id?, lang}` mengembalikan ringkasan, tipe soal, tata bahasa (pola, arti, kutipan di teks, penjelasan), kosakata kunci, tips dan strategi. Memakai kunci AI terenkripsi yang sudah ada (`ai_service`), batas harian berlaku. AI belum aktif = 503 `ai_not_configured`, UI menampilkan pesan jujur.

## Favorit
- `ClassShell` membungkus isi pelajaran dengan `CollectZone` (modul `reading`/`practice`/`other`). Furigana (`rt`) dan terjemahan (`data-collect-ignore`) tidak ikut tersimpan.

## Chat マナビ先生
- Ikon Chat membuka panel kanan (klik lagi = tutup). Tombol perlebar, layar penuh, tutup ada di kepala `SenseiChat` lewat `ChatDockContext`.
- Bug halaman kosong lama: animasi `.mnb-page-enter` meninggalkan `transform`, sehingga drawer `position: fixed` ikut induk dan terpotong. Sekarang `animation-fill-mode: backwards`, drawer alat dipasang di body.

## Dokkai
- Articles & Reading memakai ClassShell tanpa roadmap: tab Class (level, daftar, pembaca), Slide (alat baca teks materi), Materi, Latihan.
- Kategori JFT di Dokkai Practice (`?level=jft`): materi 読解 yang judul/foldernya memuat "JFT". Tidak ada = empty state jujur + tautan kelas JFT Reading.

## Revisi 2026-12-20 malam
- Suara laki-laki: suara Jepang macOS (Eddy, Reed, Rocko, Grandpa) belum dikenali sehingga dianggap perempuan. Daftar nama diperluas dan pemilih suara kini menampilkan nama suara per grup Perempuan/Laki-laki.
- Bahasa terjemahan dipilih learner (11 bahasa), disimpan di localStorage; Comprehensive Explanation memakai bahasa yang sama (prompt `reader-explain-v2`).
- Articles & Reading: daftar berita Jepang (Wikinews ja, CC BY 4.0) 3 sampai 5 menit baca, satu JSON per berita di `frontend/src/content/dokkai-news/` dengan nama file = judul berita. Atribusi (sumber, tanggal, lisensi, catatan perubahan) di akhir bacaan. Kumpulan soal reading tidak lagi tampil di sini (data Question Bank dan Learning Materials tidak dihapus).

## Hub Dokkai: Reading History (user 2026-12-21)

- "Why study Dokkai" tepat di bawah pilihan level JLPT, kartu chat マナビ先生 dihapus dari hub (chat tetap di halaman kelas lewat alat Chat).
- "Reading History" di atas Recommended readings, desain sama dengan kartunya: berita yang sudah dibaca minimal 30 detik tapi belum selesai, terbaru dulu, dengan bar dan teks "3 of 5 min read".
- Waktu baca dihitung tiap 5 detik hanya saat artikel terbuka dan tab terlihat (`lib/dokkai-read-progress.ts`, localStorage `manabi.dokkai.read.<uid>`). Selesai = waktu baca mencapai estimasi menit, atau baris sumber di akhir teks terlihat setelah minimal separuh estimasi.

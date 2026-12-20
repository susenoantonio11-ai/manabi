# 49. Alat kelas: roadmap scroll, Slide reader, Comprehensive Explanation, Favorit, Chat panel (2026-12-20)

Permintaan user 2026-12-20 (aturan tetap, CLAUDE.md 16 sampai 21). Semua lewat komponen bersama, jadi berlaku di setiap halaman kelas (Dokkai Practice, Dokkai Articles & Reading, Introduce to Japanese, kelas JFT).

## Roadmap Kelas
- `ClassShell` membungkus isi roadmap di `.mcl-roadmap-body` (scroll di dalam kartu). Kartu sticky setinggi layar.
- Grup submateri bisa dibuka/tutup (`.mcl-group-toggle`), default hanya grup yang sedang dipelajari yang terbuka.

## Tab Slide (`components/class/slide-reader.tsx`)
- Furigana: POST `/api/v1/study/reader {text}` memecah teks per kalimat dan memberi bacaan hiragana tiap token (SudachiPy, tanpa AI).
- Audio reader: Web Speech API di browser (gratis, tanpa server, tanpa biaya API). Pilihan suara perempuan/laki-laki dari suara Jepang di perangkat. Tidak ada suara laki-laki = suara ditiru dengan nada rendah dan UI memberi tahu. Kalimat yang dibaca ditandai, klik dua kali kalimat untuk membaca dari situ.
- Terjemahan: POST `/study/reader {text, translate:true, lang}`. Teks Jepang tetap, terjemahan di bawah tiap kalimat. Hasil AI di-cache di memori server.
- Comprehensive Explanation: POST `/study/explain {text, question_id?, lang}` mengembalikan ringkasan, tipe soal, tata bahasa (pola, arti, kutipan di teks, penjelasan), kosakata kunci, tips dan strategi. Memakai kunci AI terenkripsi yang sudah ada (`ai_service`), batas harian berlaku. AI belum aktif = 503 `ai_not_configured`, UI menampilkan pesan jujur.

## Favorit
- `ClassShell` membungkus isi pelajaran dengan `CollectZone` (modul `reading`/`practice`/`other`). Furigana (`rt`) dan terjemahan (`data-collect-ignore`) tidak ikut tersimpan.

## Chat マナビ先生
- Ikon Chat membuka panel kanan (klik lagi = tutup). Tombol perlebar, layar penuh, tutup ada di kepala `SenseiChat` lewat `ChatDockContext`.
- Bug halaman kosong lama: animasi `.mnb-page-enter` meninggalkan `transform`, sehingga drawer `position: fixed` ikut induk dan terpotong. Sekarang `animation-fill-mode: backwards`, drawer alat dipasang di body.

## Dokkai
- Articles & Reading memakai ClassShell tanpa roadmap: tab Class (level, daftar, pembaca), Slide (alat baca teks materi), Materi, Latihan.
- Kategori JFT di Dokkai Practice (`?level=jft`): materi 読解 yang judul/foldernya memuat "JFT". Tidak ada = empty state jujur + tautan kelas JFT Reading.

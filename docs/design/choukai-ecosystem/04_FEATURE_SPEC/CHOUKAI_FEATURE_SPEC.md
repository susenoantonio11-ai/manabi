# Feature specification — Choukai Studio

## A. Landing
- Dua cabang siswa: Choukai Learning dan Choukai Practice.
- Sidebar/header/brand konsisten dengan Dokkai dan Learning Center.
- Tombol pengelolaan materi tidak tampil pada akun siswa.

## B. Choukai Learning
- Sumber: berita Jepang, percakapan, pengumuman, budaya, kehidupan sehari-hari, dan materi guru.
- Filter JLPT N5–N1, sumber, topik, durasi, pencarian, favorit, riwayat.
- Detail: judul Jepang, sumber, level, durasi, audio player, transkrip, terjemahan, kosakata, catatan.
- Audio: play/pause, seek, volume, playback speed 0.5x–2x, timestamp/cues, loop bila tersedia.
- Transkrip dan furigana memiliki toggle independen.
- Terjemahan memakai Language Switcher existing.
- Manabi-sensei (マナビ先生) menjawab berdasarkan konteks materi yang sedang dibuka.

## C. Choukai Practice
- Pilih JLPT/JFT; JLPT menampilkan N5–N1.
- Latihan 1..N berasal dari data, bukan hardcoded.
- Ruang kelas mengikuti pola Dokkai/Hiragana: roadmap samping dapat collapse/expand.
- Header progres dan tab Class/Slide/Materi/Pembahasan mengikuti komponen existing.
- Audio/instruksi di atas; pilihan jawaban di bawah audio.
- Mode ujian menyembunyikan transkrip, kunci, pembahasan sampai submit.
- Gunakan Question Bank dan engine existing untuk soal, attempts, scoring, explanation, history.

## D. Teacher/Admin authoring
- Upload/manage hanya role Guru, Official, Admin sesuai permission matrix existing.
- UI menyembunyikan kontrol siswa; backend wajib menolak unauthorized (403).
- Wizard: Informasi Materi -> Audio & Transkrip -> Soal Latihan -> Tinjau & Simpan.
- Metadata: track, level, jenis/topik, latihan/order, judul, sumber, deskripsi, tags.
- Audio: upload, record/import existing, waveform, trim, preview, timestamps.
- Transkrip: ketik manual ATAU impor PDF dengan scan/extract/OCR existing. Kedua jalur wajib dipertahankan.
- Soal: pertanyaan, opsi, kunci, pembahasan, relasi audio/timestamp.
- Draft, preview, review, publish/unpublish mengikuti permission.
- Selaraskan dengan Content Studio policy existing; jangan buat entry point duplikat yang melanggar governance.

## E. Storage/integrasi
- Binary audio/PDF/gambar disimpan di S3 Awan VPS. PostgreSQL menyimpan metadata, relasi, status, checksum, audit.
- Gunakan bucket/key/adapter existing; jangan mengarang nama bucket.
- Signed URL/backend proxy terotorisasi; S3 secret tidak pernah di browser.
- Publish meng-upsert metadata ke Media Library dan soal ke Question Bank existing.
- Sync idempotent, retryable, tanpa duplikasi. Status S3, Media Library, Question Bank ditampilkan terpisah.
- Media Library menjadi katalog asset; Question Bank tetap sumber soal.

## F. Kontrol pembelajaran
- Toggle transkrip, Hiragana/furigana, terjemahan, auto-scroll, ukuran teks.
- Audio Reader/TTS opsional; audio asli tetap tersedia.
- Manabi-sensei menjelaskan percakapan, kosakata, tata bahasa, alasan jawaban, ringkasan/terjemahan.
- Toggle independen dan accessible; persist preference mengikuti pola existing.

## G. Non-functional
- Streaming/range request untuk audio panjang bila didukung.
- Validasi file, review, permission, audit log, retry, observability.
- Responsive, keyboard accessibility, empty/error/loading states.

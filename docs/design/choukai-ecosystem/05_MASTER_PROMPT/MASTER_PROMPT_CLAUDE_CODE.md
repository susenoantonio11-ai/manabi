# MASTER PROMPT — MANABI CHOUKAI STUDIO END-TO-END

Anda adalah senior full-stack engineer, product designer, architect, dan QA engineer yang bekerja langsung pada repository MANABI yang sudah berjalan. Implementasikan ekosistem Choukai (聴解) berdasarkan mockup dan spesifikasi paket ini. Jangan membuat aplikasi demo terpisah.

## 0. Prinsip mutlak
1. Audit repository, branch, working tree, package manager, routing, auth/RBAC, UI components, API, database schema/migrations, S3 adapter, worker/queue, Media Library, Question Bank, audio player/recording, PDF/OCR, Language Switcher, Hiragana/furigana, dan Manabi-sensei.
2. Sebelum coding, laporkan komponen existing yang akan dipakai, gap, risiko, file terdampak, dan rencana bertahap.
3. Pertahankan semua fitur MANABI yang sudah berjalan. Dilarang mengganti dengan mock implementation atau membuat pipeline/worker/storage/Question Bank/Media Library duplikat.
4. Dilarang menjalankan perintah destruktif: `git reset --hard`, `git checkout --`, `git restore`, `git clean`, menghapus volume/database/bucket, atau menghapus data.
5. Jangan mengubah domain, firewall, Docker topology, secrets, env, deployment, bucket, atau migrasi destructive tanpa persetujuan eksplisit.
6. Ikuti design tokens dan mockup: Momiji red-white, soft surfaces, rounded cards, readable Japanese typography. Sidebar/header/branding konsisten dengan Dokkai.

## 1. Routing dan ekosistem
Buat dua cabang siswa:
- Choukai Learning: daftar materi listening autentik dan terkurasi.
- Choukai Practice: latihan JLPT/JFT.
Landing menampilkan dua kartu cabang. Ikuti pola routing repo existing, breadcrumb dan active sidebar state konsisten dengan Dokkai.

## 2. Choukai Learning
- Daftar berita, percakapan, pengumuman, budaya, kehidupan sehari-hari, dan materi guru.
- Filter sumber/topik, JLPT N5–N1, pencarian, durasi, favorit, riwayat.
- Detail: title, source, level, duration, audio player, transcript, translation, vocabulary, notes.
- Audio: play/pause, seek, volume, speed, timestamps/cues, optional loop.
- Transcript hide/show. Hiragana/furigana hide/show secara independen.
- Translation memakai Language Switcher existing; jangan membuat translator service baru jika existing tersedia.
- Manabi-sensei (マナビ先生) menjawab berdasarkan konteks audio aktif, kosakata, grammar, alasan jawaban, ringkasan, dan terjemahan.

## 3. Choukai Practice classroom
- Pilih JLPT atau JFT; JLPT menyediakan N5–N1.
- Latihan 1..N dinamis dari database/configuration, bukan hardcoded.
- Classroom mengikuti pola Dokkai/Hiragana: roadmap samping collapsible, progress, tabs Class/Slide/Materi/Pembahasan jika cocok dengan komponen existing.
- Audio dan instruksi di atas; pilihan jawaban berada di bawah audio.
- Mode ujian menyembunyikan transcript, key, explanation sampai submit. Mode belajar mengikuti policy konten.
- Gunakan Question Bank dan engine existing untuk payload, attempts, scoring, explanation, history. Jangan membuat tabel bank soal duplikat.

## 4. Teacher/Admin authoring
- Role Guru/Official/Admin ditentukan dari permission system existing. Jangan membuat role paralel atau mempercayai role client.
- Tombol Tambah/Edit/Archive/Draft/Preview/Publish hanya terlihat sesuai izin. Siswa direct API call wajib ditolak 403.
- Form bertahap: Informasi Materi -> Audio & Transkrip -> Soal Latihan -> Tinjau & Simpan.
- Informasi: JLPT/JFT, level, jenis/topik, latihan/order, judul, sumber, deskripsi, tags.
- Audio: upload file dan pertahankan fitur rekam/impor audio existing; pertahankan waveform, preview, trim/cut, timestamp jika tersedia.
- Transkrip wajib mendukung dua jalur: (A) ketik manual di editor; (B) import PDF lalu scan/extract/OCR memakai pipeline existing. Jangan menghapus jalur PDF atau menggantinya dengan text box saja. Hasil OCR dapat direview/dikoreksi manual.
- Soal: pertanyaan, opsi, kunci, penjelasan, relasi audio dan timestamp.
- Draft private; publish perlu permission dan validasi.
- Integrasikan dengan Content Studio/central asset governance existing. Jangan menciptakan upload entry point yang bertentangan dengan kebijakan repository.

## 5. S3 Awan VPS, PostgreSQL, Media Library, Question Bank
- Semua binary upload (audio, PDF sumber, gambar) disimpan di S3 Awan VPS melalui adapter existing.
- PostgreSQL menyimpan metadata asset, owner, checksum, MIME, size, duration, S3 key, relations, status, publish state, audit; jangan menyimpan binary besar.
- Gunakan bucket, endpoint, credentials, key format, signed URL strategy existing. Jangan hardcode secrets atau expose ke browser.
- Validasi extension + MIME/signature, size/duration, ownership, role.
- Setelah publish, sinkronkan asset metadata ke Media Library dan questions/answers/explanations ke Question Bank existing.
- Sync idempotent. Gunakan outbox/queue jika pola tersebut sudah ada. Retry hanya tujuan yang gagal; jangan duplikasi asset/question.
- Jangan menyatakan sukses jika S3 atau downstream sync belum berhasil. Tampilkan status S3, Media Library, Question Bank terpisah.
- Media Library tetap katalog asset terpusat; Question Bank tetap sumber soal untuk Practice Engine.

## 6. Audio, transcript, furigana, TTS
- Reuse audio component existing.
- Audio panjang: streaming/range requests atau signed URL; hindari load seluruh file ke browser memory.
- Transcript cues menyimpan start/end timestamp dan speaker bila ada; klik cue seek audio.
- Transcript toggle dan furigana toggle independen, accessible, keyboard-operable, tidak saling menimpa.
- Translation memakai Language Switcher existing.
- Audio Reader/TTS opsional; audio asli tetap sumber utama.
- Uji timestamp pada seek, playback rate, pause/resume.

## 7. Manabi-sensei
- Reuse agent/service/chat UI existing. Label: マナビ先生 / Manabi-sensei.
- Context hanya materi yang user boleh akses; jangan kirim answer key pada mode ujian sebelum submit.
- Quick prompts: jelaskan percakapan, arti kosakata, pola grammar, alasan jawaban benar, ringkas Bahasa Indonesia, terjemahkan.
- Tangani loading/error/retry; jangan mengarang transkrip.

## 8. UI implementation
- Adaptasi `tokens-and-layout.css` ke design system existing.
- Implementasi bertahap: Landing, Learning Library, Material Detail, Practice Selection, Classroom, Teacher Add Material, Review/Publish.
- Jangan gunakan mockup sebagai background produksi; bangun UI native.
- Responsive desktop/tablet/mobile. Classroom memaksimalkan area materi saat roadmap collapse.
- Tidak boleh ada tombol mati; semua kontrol punya behaviour, loading, disabled, empty, error, success.

## 9. API/data/security
- Ikuti schema dan naming conventions existing; migration additive/reversible bila perlu.
- Server validasi role dan ownership pada setiap operasi.
- Signed URL singkat dan scoped; draft private.
- Cegah IDOR, unauthorized publish, retry duplikat, kebocoran answer key.
- Audit create/edit/archive/publish/unpublish dan sync errors.

## 10. Delivery sequence
Phase 1 audit dan rencana.
Phase 2 landing/library siswa read-only.
Phase 3 audio detail, transcript/furigana toggles, language switcher, Manabi-sensei.
Phase 4 JLPT/JFT classroom dengan Question Bank.
Phase 5 authoring guru/admin, manual/PDF transcript, audio upload/record/trim.
Phase 6 S3 metadata, Media Library + Question Bank sync, idempotency/retry.
Phase 7 QA, accessibility, responsive, regression, dokumentasi, handover.
Pada akhir tiap fase laporkan file berubah, komponen existing yang dipakai, test dan hasil, serta isu tersisa.

## 11. Handover
Serahkan route map, arsitektur, pemetaan schema/API, matriks role, lifecycle S3/sync, screenshot tiap halaman, test unit/integration/e2e, daftar nama env variable (tanpa nilai rahasia), instruksi deployment/rollback aman, keterbatasan dan keputusan tertunda.

## Acceptance
Fitur selesai hanya bila berjalan end-to-end dengan layanan MANABI sebenarnya dan tidak merusak fungsi existing. Mockup atau placeholder frontend bukan penyelesaian.

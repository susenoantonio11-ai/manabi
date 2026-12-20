# Product Requirements — Universal Add Material

## 1. Konsep

MANABI menggunakan satu **Universal Add Material Workspace** yang dapat dipakai pada semua kelas dan program. Perbedaan JLPT, JFT-Basic, MANABI Foundation, General Japanese, atau kelas khusus ditentukan oleh metadata tujuan, template, dan konfigurasi kelas — bukan oleh halaman import yang berbeda-beda.

Halaman harus mengikuti bahasa visual MANABI pada referensi pengguna:
- Sidebar putih dengan logo MANABI dan navigasi yang sudah ada.
- Header/topbar, breadcrumb, search, notifikasi, bahasa, dan profil mengikuti aplikasi saat ini.
- Kanvas terang, kartu bersudut halus, border lembut, tipografi profesional.
- Aksen merah MANABI digunakan secara terukur untuk tombol utama, tab aktif, status, dan penekanan.
- Jangan memperkenalkan navy/ungu sebagai tema utama baru.
- Hindari gradient berlebihan dan merah yang terlalu dominan.
- Pertahankan quick action rail kanan (Participants, Chat, Materials, Assignments) bila memang tersedia pada halaman Class saat ini.

## 2. Entry point

Di halaman Class, tombol `Add Material` membuka workspace universal. Role yang dapat mengakses:
- Official: sesuai cakupan organisasi dan hak administrasi.
- Teacher: sesuai kelas/course yang ditugaskan.

Student tidak boleh melihat atau menggunakan fitur pengelolaan materi.

## 3. Dua metode penambahan

### A. Import Material
Menerima sumber yang didukung backend saat ini, misalnya:
- Dokumen: PDF, DOCX, PPTX, TXT.
- Audio: MP3, WAV, M4A dan format lain yang memang telah didukung pipeline.
- Video: MP4, MOV, WebM dan format lain yang memang didukung pipeline.
- Gambar: JPG/PNG bila pipeline yang ada mendukungnya.

Jangan menampilkan format sebagai “didukung” sebelum diverifikasi terhadap backend/worker aktual.

### B. Create Manually
Guru/Official membuat materi dari editor kosong atau template. Dapat menyusun teks, heading, contoh bahasa Jepang, vocabulary, grammar, kanji, media yang sudah ada, dan pertanyaan.

## 4. Workflow utama

1. Import atau Create.
2. Isi metadata tujuan.
3. Pilih Learning Material Template.
4. Jalankan pemrosesan melalui backend yang sudah ada jika sumber membutuhkan ekstraksi.
5. Edit hasil ekstraksi dalam editor terpadu.
6. Preview sebagai tampilan kelas/siswa.
7. Simpan Draft atau Publish.
8. Setelah publish berhasil, backend mendistribusikan/menghubungkan material ke Question Bank dan Media Library sesuai mekanisme yang sudah ada.

UI tidak boleh mengklaim sukses publish jika backend belum mengonfirmasi keberhasilan.

## 5. Metadata tujuan

Gunakan field yang memang tersedia pada sistem saat audit. Target konseptual:
- Program: JLPT, JFT-Basic, MANABI Foundation, General Japanese, Custom.
- JLPT level: N5, N4, N3, N2, N1 (hanya bila program JLPT).
- JFT level: gunakan pilihan resmi yang sudah tersedia di sistem; jangan mengarang taxonomy baru.
- Course.
- Class.
- Module.
- Lesson.
- Subject/topic.
- Material title.
- Description.
- Tags.

Field bersifat dinamis berdasarkan program/kelas dan sumber data backend. Jangan hardcode daftar course/class bila endpoint katalog sudah tersedia.

## 6. Material template

Material Template menentukan struktur isi dan aktivitas, bukan keseluruhan layout halaman Class.

Contoh:
- Video Lesson.
- Listening.
- Reading.
- Grammar.
- Vocabulary.
- Kanji.
- Practice / Quiz.
- Mixed Lesson.
- Custom Template.

Setelah dipilih, template mengisi struktur awal yang tetap dapat diedit.

## 7. Universal content editor

Editor mendukung blok yang relevan dengan materi:
- Heading dan paragraf.
- Teks Jepang.
- Furigana/reading.
- Romaji opsional.
- Terjemahan Indonesia.
- Vocabulary.
- Grammar explanation.
- Kanji.
- Dialogue.
- Image.
- Audio player.
- Video player.
- Transcript/subtitle.
- Exercise/question blocks.
- Learning objectives / Can-do.
- References dan source attribution.

Jangan memaksakan semua blok pada setiap template. Template menentukan blok awal.

## 8. Preview

Preview harus mencerminkan bagaimana materi akan tampil di tab Class/Materials/Practice yang relevan. Sediakan mode preview siswa, tetapi ini hanya simulasi UI untuk Teacher/Official — bukan membuka hak akses pengelolaan kepada siswa.

## 9. Draft dan Publish

- Save Draft: menyimpan tanpa membuat materi tersedia untuk siswa.
- Preview Class: melihat hasil render sebelum publikasi.
- Publish Material: memanggil alur publikasi backend yang sudah ada.
- Tampilkan status pemrosesan dan distribusi yang berasal dari respons API.
- Jika distribusi ke Question Bank atau Media Library gagal sebagian, tampilkan status parsial dan gunakan retry/status mechanism yang sudah tersedia; jangan menampilkan status sukses penuh.

## 10. Universal design principle

Satu workspace, banyak jenis konten. Jangan membuat halaman import terpisah untuk JLPT, JFT, audio, video, atau dokumen bila perbedaannya dapat ditangani dengan template dan metadata.

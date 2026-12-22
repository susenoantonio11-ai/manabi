# 59. Smart Classroom (dulu AI Virtual Classroom) di semua halaman kelas

> Diperbarui oleh docs/64 (2026-12-22): nama tombol, Smartboard, figur Sensei, garis play, dan mode penjelasan.

## Perubahan 2026-12-22 (user, template tetap semua halaman kelas, menggantikan bagian yang berbeda di bawah)
- Nama fitur menjadi **Smart Classroom** di banner, tab, dan kepala ruang kelas (`SMART_CLASSROOM` di `lib/brand-assets.ts`).
- Gambar マナビ先生 dihapus dari banner. Avatar tetap ada di dalam ruang kelas.
- Banner lebih ringkas, kartu putih dengan lengkung abu-abu tipis (acuan gambar user). Tombol "Masuk Kelas Virtual" tetap.
- Tagline baru dari user, terjemahan EN/ID/JA lewat `virtualClass.bannerText`.

Permintaan user 2026-12-21: tambahkan environment AI Virtual Class yang terintegrasi di SEMUA halaman kelas, hanya
menambah desain (tidak mengubah atau menghapus fitur lain), memakai avatar live マナビ先生. Acuan: `docs/design/ai-virtual-class/`
(banner, mockup integrasi, gambar "Live Virtual Teacher Greeting").

## Yang ditambahkan (sekali di ClassShell, otomatis di semua kelas)
- Banner kartu **AI Virtual Classroom** di antara judul kelas dan area kelas: avatar live, judul, deskripsi, tiga
  fitur (Papan Tulis Interaktif, Tanya Jawab Interaktif, Latihan Interaktif) dan tombol **Masuk Kelas Virtual**.
- Tab **AI Virtual Classroom** bertanda *New* di ujung baris tab Class/Slide/Materi/Latihan.
- Ruang kelas virtual (isi tab itu):
  - Panggung avatar + sapaan Jepang (dibacakan Text-to-Speech perangkat, suara laki-laki bila ada).
  - Papan Tulis Interaktif: teks Jepang dari materi yang sedang dibuka (baris yang sebagian besar kana/kanji) ditulis
    di papan memakai SlideReader (furigana tanpa AI, audio, terjemahan di bawah kalimat, Comprehensive Explanation AI).
    Teks papan bisa diubah. Mode "Coret bebas" = canvas untuk latihan menulis, hanya di perangkat, tidak disimpan.
  - Tanya Jawab Interaktif membuka Chat マナビ先生 kelas (API tutor yang sudah ada). Latihan Interaktif pindah ke tab Latihan.
- Halaman Tambah Materi (admin) memakai `virtualClass={false}`.

## Aturan
- Data nyata saja. AI mati = pesan jujur dari SlideReader/Chat. Jawaban AI butuh login Student ID (gerbang backend).
- Avatar: `MANABI_SENSEI_LIVE` di `lib/brand-assets.ts`. Atas permintaan user, tangan yang menyapa dihilangkan:
  aset = bingkai potret kiri (x 0-940 dari 1448 px) dari gambar asli, LIVE dan name tag tetap. srcset native + setengah.
- Teks hitam, merah hanya aksen. Label ikut language switcher (`virtualClass.*` di locales).
- Komponen: `components/class/ai-virtual-class.tsx`, gaya `.avc-*` dan `.mcl-tab-virtual` di globals.css.

## Tahap 2: environment ruang kelas (user 2026-12-21, kit ~/Downloads/MANABI_AI_Virtual_Classroom_E2E_Kit)
Komponen `components/class/ai-virtual-room.tsx`, gaya `.avr-*`. Tetap di dalam ClassShell, jadi kolom kanan 4 alat dan
kartu Learning Progress selalu tampil (aturan user). Roadmap disembunyikan sementara saat masuk dan dikembalikan saat keluar.
- Kepala: lambang `ManabiLogo` resmi (nama + tagline tidak diubah) + "Virtual Classroom", judul pelajaran, timer sesi
  nyata, status AI dari `/ai/status`, status "Video belum aktif", Pengaturan, Keluar Kelas.
- Tab: Papan Tulis, Video (Jitsi), Materi, Latihan, Kuis, Catatan (catatan hanya di perangkat).
- Ubin avatar (tanpa tangan) dengan status Siap/Mendengarkan/Berpikir/Suara aktif/AI belum aktif. Saat bicara hanya
  gerak halus + gelombang suara; TIDAK ada lip-sync dan UI tidak mengklaimnya.
- Papan tulis hijau: `virtualLesson.board` dari halaman kelas (Grammar: pola aktif Grammar Library, rumus, contoh dengan
  furigana token). Halaman lain: teks Jepang materi yang dibuka lewat SlideReader. Mode coret bebas lokal.
  Bacakan papan (TTS perangkat), "Sensei, jelaskan" (AI Tutor).
- Panel kanan: Team Sensei (AI Tutor `/ai/tutor/messages`, satu percakapan), Transkrip (yang dibacakan dan pertanyaan
  suara), Peserta (Anda + AI Manabi Sensei).
- Mikrofon: pengenalan suara browser (Web Speech) setelah persetujuan tertulis, teks dikirim ke AI Tutor, jawaban
  dibacakan. Barge-in: menekan mikrofon menghentikan suara Sensei. AI mati = tombol nonaktif + pesan jujur.
- Panel Pembelajaran 4 kartu (Tujuan dari data pola, Materi Kelas, Latihan Cepat = PatternDrill soal Question Bank,
  Progress dari progres kelas + jumlah status pola), hide/unhide di sessionStorage tanpa mereset papan.
- Toolbar: Mikrofon, Kamera dan Bagikan Layar (nonaktif, server Jitsi belum ada), Whiteboard, Angkat Tangan, Chat,
  Pengaturan (bahasa mikrofon/suara, bacakan jawaban), Layar Penuh (Fullscreen API).
- Belum dikerjakan (butuh infrastruktur, sesuai kit): Jitsi Meet self-hosted + JWT room, AI voice gateway di server,
  avatar lip-sync, transkrip tersimpan di server. Papan tulis hijau memakai teks kapur terang (pengecualian aturan teks
  hitam karena latar gelap), tanpa merah.

## Tahap 3: マナビ先生 berbicara (user 2026-12-21 23:40 WIB)

User: "kalau hanya membaca tidak ada bedanya dengan kelas biasa", avatar harus terlihat berbicara, bukan suara keluar
dari fitur audio. Diuji dulu di 1 materi Grammar (`/grammar/learn`), komponen ruang kelas dipakai semua kelas.

- **Mesin suara server**: VOICEVOX ENGINE versi CPU (`voicevox/voicevox_engine:cpu-ubuntu24.04-0.26.2`, LGPL v3) di VPS,
  container `manabi-tts-prod` di jaringan internal saja (tanpa port publik), dipasang dan dijaga oleh
  `deploy/manabi-deploy.sh` (`ensure_tts`, batas 1,5 GB RAM dan 2 CPU, butuh sisa disk 10 GB, `TTS_IMAGE=off` mematikan).
  Backend: `TTS_URL`, `GET /study/tts/status`, `POST /study/tts` (WAV 24 kHz per kalimat, cache LRU per proses,
  120/menit). Gagal = 503 jujur.
- **Suara**: default laki-laki 玄野武宏 (ノーマル), pilihan perempuan 冥鳴ひまり. Syarat keduanya (dibaca dari
  `/speaker_info` engine): boleh komersial dan non-komersial dengan kredit "VOICEVOX:<nama>". Kredit selalu tampil di
  bawah avatar. 青山龍星 tidak dipakai karena pemakaian oleh badan usaha perlu izin tambahan.
- **Mulut bergerak**: lapisan kedua dari gambar resmi yang sama (`img.avc-mouth`), hanya area mulut terlihat lewat mask
  lembut, direntang ke bawah dari garis gigi atas sesuai `--mouth` (0..1). Nilai `--mouth` = RMS audio yang sedang
  diputar (Web Audio AnalyserNode, `lib/sensei-voice.ts`). Kepala bergerak halus saat berbicara. Gambar tidak digambar
  ulang, jadi tidak ada kedip mata (butuh mengubah gambar mata).
- **Cadangan**: teks non-Jepang (VOICEVOX hanya bahasa Jepang) atau server suara mati = suara perangkat (Web Speech).
  Audionya tidak bisa dianalisis, jadi mulut digerakkan event batas kata (`onboundary`). UI menyebut sumber suara.
- Tidak ada klaim sinkron bibir: teks UI menyebut "mulut ikut keras-pelan suara (bukan sinkron bibir)".
- Deploy: skrip deploy baru terpasang setelah deploy PR 156, lalu menyalakan `manabi-tts-prod` pada siklus timer
  berikutnya. Backend baru mendapat `TTS_URL` pada deploy sesudahnya (deploy kedua), sampai saat itu kelas memakai suara
  perangkat dengan pesan jujur.

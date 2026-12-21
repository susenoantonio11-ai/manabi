# 53. Ekosistem Choukai 聴解 (user 2026-12-21)

Kit: `~/Downloads/PROJECT MANABI/Studio Class/5.Choukai_Studio_End_to_End_Design_Code_Prompt` (salinan di
`docs/design/choukai-ecosystem`). User: kerjakan dengan memperhatikan memori proyek, dan nama menu sidebar tidak diubah
(menu tetap "Choukai", sidebar tidak disentuh). Aturan proyek menang atas mockup bila berbeda.

## Rute
- `/practice/choukai` = Choukai Hub (`components/choukai/choukai-hub.tsx`): banner SceneBanner (`MODULE_BANNERS`), Back +
  breadcrumb, dua kartu besar Choukai Learning dan Choukai Practice (ilustrasi HTML/CSS, chip level / Latihan JLPT /
  Latihan JFT / Evaluasi, tombol merah lebar), Manfaat Belajar Choukai, pilihan level, Riwayat Belajar, materi untuk
  dipelajari, progres, akses cepat (Jadwal Belajar `/planner` yang sudah ada), tips. Tautan lama `?material=ID`
  diteruskan ke `/practice/choukai/learning`. `?level=N` dari JLPT Hub memilih level.
- `/practice/choukai/learning` = daftar Choukai Learning (`choukai-materials.tsx`, Listening Studio lama diperluas; sejak docs/54 pindah ke `/course/jlpt/choukai`, Choukai Learning menjadi pusat listening praktis):
  tab Audio & Materi / Riwayat, filter sumber, durasi, level, cari, workspace (audio asli per Mondai/soal, petunjuk),
  tombol ke kelas, Learning Mode, Exam Mode.
- `/practice/choukai/learning/class?material=ID&q=QID&tab=` = kelas Choukai Learning (`choukai-learn-class.tsx`) di ClassShell.
- `/practice/choukai/practice?level=N|jft&material=&q=&tab=` = Choukai Practice (`choukai-practice-class.tsx`) di ClassShell.
- Learning Mode `/practice/choukai/[id]/learn` dan Exam Mode `/practice/choukai/[id]/exam` tetap (tidak diubah).

## Data (nyata saja, tanpa backend baru)
- Choukai Learning: paket listening yang dipublish dari Content Studio -> Question Bank -> Learning Material
  (`GET /choukai/catalog`), isi kelas dari `GET /choukai/exams/{id}/learning` (klip per soal dari SATU audio asli,
  segmen transkrip Whisper, topik, kunci, pembahasan). Jawaban dan posisi tersimpan di sesi Learning Mode
  (`/choukai/exams/{id}/attempts`, `PATCH /choukai/attempts/{id}`), jadi bisa dilanjutkan di perangkat lain.
- Audio: file asli di S3 Garage lewat `/api/media?id=` (range request, tidak dimuat utuh ke memori browser).
- Choukai Practice: katalog Learning Materials kategori `listening` + sesi `POST /learning-materials/session
  {categories:["listening"]}` (mesin yang sama dengan Dokkai/Grammar). Roadmap per sumber -> Latihan n (10 soal) -> soal.
  JFT = materi 聴解 yang judul/foldernya memuat "JFT"; kosong = status jujur + tautan kelas JFT Choukai.
- Hub: progres = paket yang sudah dibuka (sesi Learning/Exam), jumlah Exam Mode selesai dan skor terbaik dari katalog,
  latihan dari sesi Learning Materials kategori listening. Tidak ada angka contoh mockup.

## Kontrol pembelajaran (mockup 05)
Teks Transkrip dan Hiragana ON/OFF terpisah (`manabi.choukai.view`), terjemahan di bawah tiap baris transkrip dengan
bahasa pilihan learner (sama dengan alat Slide, `manabi.slide.reader`), Audio Reader (TTS browser, audio asli tetap
utama), kecepatan 0.5x sampai 2x, ulangi klip, volume. Klik baris transkrip memindah audio, baris aktif disorot.
Furigana = POST `/study/reader` (tanpa AI), terjemahan = AI (pesan jujur bila AI mati).

## Diseragamkan dengan aturan proyek
- Tab standar Class/Slide/Materi/Latihan (tab Pembahasan mockup tidak dibuat: pembahasan tampil setelah menjawab).
- Practice: audio dan perintah di atas, pilihan 1-4 di bawah audio. Transkrip, kunci, pembahasan baru tampil setelah
  menjawab. Slide menambahkan transkrip hanya setelah menjawab.
- Chat マナビ先生 hanya lewat alat Chat (konteks: paket, Mondai, soal, transkrip klip). Panel chat permanen dan
  toolbar anotasi mockup tidak dibuat.
- Favorit lewat CollectZone, roadmap scroll + hide + per sumber, semua teks hitam, merah hanya aksen (pemutar merah).
- Ilustrasi kartu hub HTML/CSS (tajam di HP). Foto mockup (headphone, lembar soal, pagoda, sakura) tidak dipakai.
- Tambah Materi (mockup 04) = halaman universal `/course/add-material` (course `choukai`). Pengolahan audio Choukai
  (deteksi Mondai/soal, transkrip, impor PDF + OCR, kunci, publish) tetap di Content Studio
  (`/resources/content-studio/choukai`), tidak dibuat wizard paralel.

## Uji
`e2e/choukai-ecosystem.mjs` (45 cek lokal dengan backend + Postgres nyata dan audio mp3 asli, termasuk layar 390 px).

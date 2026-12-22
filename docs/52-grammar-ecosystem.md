# 52. Ekosistem Grammar 文法 (user 2026-12-21)

Kit: `~/Downloads/PROJECT MANABI/Studio Class/6. Grammar_Ecosystem` (salinan di `docs/design/grammar-ecosystem`).
User: "ekosistem grammar harus sama dengan ekosistem reading", mockup yang berbeda dari aturan proyek diseragamkan.

## Rute
- `/grammar` = Grammar Hub (`components/grammar/grammar-hub.tsx`): banner SceneBanner (`MODULE_BANNERS`), Back + breadcrumb,
  pilihan level, Why study Grammar, kartu Grammar Learning dan Grammar Practice, Program Belajar Terarah & Terjadwal
  (ke Jadwal Belajar `/planner` yang sudah ada, tanpa jadwal palsu), Riwayat Belajar, Pola berikutnya, progres, akses cepat, tips.
  Tautan lama `/grammar?id=` / `?focus=` dibuka di `/grammar/learn?point=`.
  Bagian "Pola favorit" menampilkan pola berbintang milik learner.
- `/grammar/library` (halaman Grammar Library lama) DIHAPUS (user 2026-12-22). Route dialihkan di `next.config.ts`: `?id=` ke
  `/grammar/learn?point=`, sisanya ke `/grammar`. Data pola dan API `/grammar/*` tetap. Form tambah/ubah/hapus pola satu per satu
  dan catatan pribadi ikut hilang dari UI (API masih ada); pola baru masuk lewat `/grammar/import`.
- `/grammar/learn?level=N&point=ID&tab=` = Grammar Learning (`grammar-learn-class.tsx`) di ClassShell.
- `/grammar/practice?level=N|jft&q=&tab=` = Grammar Practice (`grammar-practice-class.tsx`) di ClassShell.

## Data (nyata saja)
- Pola: Grammar Library (`GET /grammar?level=N`, `/grammar/facets`, `/grammar/{id}`). Modul roadmap = kategori pola.
- Status belajar learner: `PUT /grammar/{id}/state`. Membuka pola mencatat `last_studied_at` (Riwayat Belajar) dan
  mengubah Baru menjadi Sedang dipelajari. Progres = pola berstatus Paham/Dikuasai.
- Latihan satu pola: `POST /practice/sessions {mode: learning, filters.grammar_id}` (soal Question Bank yang terhubung).
- Grammar Practice: katalog Learning Materials kategori `grammar` + sesi `POST /learning-materials/session
  {categories:["grammar"]}` (mesin yang sama dengan Dokkai). Roadmap = Latihan 1, 2, 3 (10 soal per latihan).
  JFT = materi 文法 yang judul/foldernya memuat "JFT"; kosong = status jujur + tautan kelas JFT Grammar.

## Diseragamkan dengan aturan proyek
- Tab standar Class/Slide/Materi/Latihan. Tab "Pembahasan" mockup tidak dibuat: pembahasan tampil setelah menjawab.
- Slide = SlideReader (furigana, audio, terjemahan di bawah kalimat, Comprehensive Explanation). Toolbar anotasi mockup
  tidak dibuat (tidak ada di standar kelas). Furigana contoh kalimat bisa ON/OFF (`manabi.grammar.furigana`).
- Chat マナビ先生 hanya lewat alat Chat, Favorit lewat CollectZone, roadmap scroll + hide, semua teks hitam.
- Gambar kartu hub: ilustrasi HTML/CSS (tajam di HP). Gambar Dokkai bertuliskan 読解 tidak dipakai.
- Tambah Materi Grammar (mockup 04) = halaman universal `/course/add-material` (docs/50, course `grammar`), bukan form baru.
  Impor pola grammar dari PDF tetap di `/grammar/import`.

## Uji
`e2e/grammar-ecosystem.mjs` (23 cek lokal dengan backend + Postgres nyata).

## Revisi tampilan (user 2026-12-21)
User: tampilan harus mengikuti mockup folder, ekosistem tetap seperti Reading.
- Hub: langsung di bawah breadcrumb dua kartu besar seperti mockup (ilustrasi 文法, judul, deskripsi, chip N5..N1 + JFT
  ke kelas, chip Latihan JLPT / Latihan JFT / Drill, tombol merah lebar), lalu kartu Program Belajar Terarah & Terjadwal.
  Di bawahnya bagian ekosistem Reading (level, Why study, Riwayat, progres per level, akses cepat, tips).
- Grammar Learning: kartu Pola Tata Bahasa (pil merah, pola besar + romaji, arti, penjelasan) dengan kotak Info pola di
  kanan (pengganti Can-do: data Can-do tidak ada, jadi tidak dikarang), bagian Pola & Rumus (kotak rumus + Arti/Jenis),
  Contoh Kalimat (pola disorot, tombol putar), toolbar bawah Hiragana (ふりがな) / Terjemahan / Audio Reader (TTS) + navigasi.
  Roadmap: Program Grammar – Nx + Progres Kelas, Modul 01: kategori, Pertemuan n.
- Grammar Practice: judul bagian "Pertanyaan" + instruksi; roadmap per sumber materi (CLAUDE.md 23): sumber -> Latihan n -> soal.
- Tetap tidak dibuat (aturan proyek): panel chat permanen (chat hanya lewat alat Chat), tab Pembahasan, toolbar anotasi.

# MASTER PROMPT CLAUDE CODE — MANABI GRAMMAR ECOSYSTEM
## End-to-end implementation brief

Anda bertindak sebagai Senior Product Engineer, UI/UX Engineer, Frontend Architect, dan Backend Integration Engineer untuk MANABI. Implementasikan ekosistem Grammar (文法) berdasarkan mockup yang disetujui dan code reference dalam paket ini.

## 1. ATURAN UTAMA: AUDIT SEBELUM MENGUBAH
1. Audit repository, branch, status git, struktur route, komponen Class Hiragana, Dokkai, Choukai, Question Bank, Media Library, role/permission, API, database, S3 storage, AI tutor/Manabi Sensei, Language Switcher, TTS/Audio Reader, dan roadmap.
2. Jangan mengasumsikan nama file, endpoint, tabel, schema, role, atau service. Temukan implementasi yang benar di repository.
3. Buat laporan singkat: komponen yang dapat digunakan ulang, komponen yang perlu diperluas, gap, risiko, dan rencana perubahan.
4. Jangan menghapus, mengganti, atau merusak fitur yang sudah berjalan.
5. Jangan membuat sistem paralel untuk roadmap, question bank, upload, S3, Media Library, TTS, terjemahan, atau Manabi Sensei jika layanan yang sama sudah ada.
6. Jangan melakukan operasi destruktif: `git reset --hard`, `git checkout --`, `git restore`, `git clean`, drop/truncate database, menghapus volume/bucket, atau menghapus file pengguna.
7. Jangan mengubah deployment, Docker network/volume, firewall, domain, environment secrets, database, bucket, atau infrastruktur VPS tanpa persetujuan eksplisit.
8. Pertahankan perubahan lokal yang belum di-commit.

## 2. TUJUAN PRODUK
Grammar memiliki dua jalur utama:
- Grammar Learning: pembelajaran tata bahasa yang terarah, bertahap, terjadwal, berbasis level dan tema.
- Grammar Practice: latihan soal tata bahasa untuk JLPT dan JFT, menggunakan Question Bank dan engine latihan MANABI yang sudah tersedia.

Semua halaman Class harus konsisten dengan pola Class Hiragana/Dokkai yang telah disetujui: roadmap kiri yang dapat disembunyikan/dimunculkan, area materi utama, tab kelas, dan panel kanan untuk alat belajar serta Manabi Sensei.

## 3. HALAMAN DAN ROUTING
Implementasikan empat layar sesuai mockup:
1. Grammar Hub — pintu masuk Learning dan Practice, level, progres, serta jadwal.
2. Grammar Learning Class — roadmap modul/pertemuan, materi tata bahasa, contoh, pola kalimat, latihan, pembahasan.
3. Grammar Practice Class — roadmap latihan dan soal, mendukung JLPT maupun JFT.
4. Tambah Materi Grammar — halaman khusus Guru/Official/Admin.

Gunakan pola routing dan layout yang berlaku di aplikasi. Jangan membuat route duplikat jika route yang ekuivalen sudah ada. Breadcrumb dan Back harus mengikuti navigasi aplikasi.

## 4. GRAMMAR HUB
- Tampilkan dua kartu utama: Grammar Learning dan Grammar Practice.
- Tampilkan level JLPT N5, N4, N3, N2, N1 serta jalur JFT bila tersedia dalam sistem.
- Tampilkan program belajar terarah dan terjadwal, target, progres, dan tautan ke jadwal Grammar.
- Filter level/ujian harus memengaruhi data yang ditampilkan, bukan hanya dekorasi.
- Jangan mengarang jumlah materi, statistik, atau progres. Gunakan data aktual atau empty state.

## 5. GRAMMAR LEARNING CLASS
### Layout konsisten
- Roadmap Kelas di kiri, dapat hide/unhide melalui tombol yang jelas dan accessible.
- Ketika roadmap disembunyikan, konten utama melebar; ketika ditampilkan, pilihan modul/pertemuan tetap terlihat dan state aktif terjaga.
- Area utama memiliki tab Class, Slide, Materi, Latihan, Pembahasan. Gunakan tab yang telah ada bila tersedia.
- Panel kanan: Peserta, Chat, Materi, Tugas, Catatan/fitur yang memang tersedia, dan Manabi Sensei.
- Header menampilkan kelas, modul, pertemuan, level, serta progres.
- Jangan menaruh kontrol guru pada akun siswa.

### Konten Grammar
- Penjelasan pola tata bahasa: makna, fungsi, bentuk/rumus, nuansa, tingkat kesopanan, batasan penggunaan.
- Contoh kalimat Jepang dengan furigana jika sumber data mendukung, terjemahan Indonesia/English melalui Language Switcher, dan audio/TTS jika tersedia.
- Bandingkan pola yang mirip dan jelaskan perbedaannya.
- Tampilkan kesalahan umum dan konteks penggunaan.
- Materi harus disusun berurutan sesuai roadmap dan prasyarat.
- Pertahankan Hiragana Hide/Unhide yang sudah ada. Jangan membuat implementasi kedua. Siswa dapat menampilkan/menyembunyikan bantuan hiragana sesuai preferensi.
- Pertahankan Audio Reader/TTS yang sudah ada. Kontrol play/pause, progress, speed, dan pemilihan teks hanya jika didukung implementasi eksisting.
- Teks Jepang dapat dipilih dan diterjemahkan melalui Language Switcher. Jangan menerjemahkan otomatis secara permanen atau menimpa teks sumber.
- Pertahankan alat anotasi/slide jika sudah tersedia.

### Jadwal dan keterarahan
- Learning plan memiliki urutan materi, target pertemuan, estimasi durasi bila tersedia, status (belum dimulai/berjalan/selesai), dan tanggal target.
- Jadwal harus berasal dari data plan yang tersimpan. Jangan membuat jadwal palsu.
- Jika ada integrasi Google Calendar, gunakan konektor/integrasi yang sudah ada dan minta otorisasi yang diperlukan. Jangan mengirim event tanpa persetujuan user.
- Materi terkunci hanya jika aturan prasyarat memang dikonfigurasi; jelaskan alasan lock.

## 6. GRAMMAR PRACTICE CLASS
- Layout sama dengan Grammar Learning Class: roadmap kiri hide/unhide, area tengah, panel kanan dan Manabi Sensei.
- Mendukung kategori ujian JLPT dan JFT. Filter program/level wajib memengaruhi bank soal.
- JLPT: N5–N1 sesuai metadata soal yang tersedia.
- JFT: gunakan struktur/tingkat JFT yang memang disediakan sistem; jangan memetakan level JLPT ke JFT secara asal.
- Roadmap dapat dikelompokkan per program, level, tema, set, dan Latihan 1, 2, 3, 4, dst.
- Pertahankan Question Bank, answer key, pembahasan, penilaian, attempt history, dan progress yang sudah ada.
- Pilihan jawaban berada di bawah pertanyaan, mengikuti pola Class yang telah disetujui.
- Jangan menampilkan kunci jawaban sebelum submit/ketika mode ujian, kecuali aturan produk memang mengizinkan.
- Tampilkan hasil, pembahasan, dan rekomendasi review setelah submit sesuai aturan ujian/latihan.
- Simpan progress/attempt melalui API eksisting dan pastikan retry/idempotency sesuai desain backend.

## 7. TAMBAH MATERI GRAMMAR — GURU/OFFICIAL/ADMIN
- Halaman tambah materi hanya dapat diakses role yang sah berdasarkan sistem RBAC yang sudah ada.
- Role check wajib di backend/API, bukan sekadar menyembunyikan tombol di frontend.
- Unauthorized direct route/API harus ditolak sesuai pola aplikasi (403/redirect).
- Form mencakup:
  A. Program: JLPT atau JFT.
  B. Level: JLPT N5–N1; untuk JFT gunakan level/metadata JFT yang tersedia.
  C. Tema/kategori dan urutan materi.
  D. Judul, deskripsi, tujuan belajar, prasyarat, estimasi durasi.
  E. Penjelasan pola, rumus, makna, nuansa, contoh kalimat dan terjemahan.
  F. Soal latihan, opsi jawaban, jawaban benar, pembahasan.
  G. Media pendukung: gambar dan audio.
- Input teks dapat diketik manual.
- Pertahankan impor PDF dan ekstraksi teks yang sudah dibangun. Jangan menghilangkan atau mengganti pipeline PDF/OCR eksisting. Tampilkan hasil ekstraksi untuk ditinjau dan diedit sebelum disimpan/publikasi.
- Audio: pertahankan cara upload/rekam/impor dan pemrosesan audio yang telah ada. Validasi format, ukuran, durasi, dan status proses sesuai backend yang nyata.
- Simpan sebagai Draft atau Publikasikan setelah validasi dan review.
- Tampilkan status sinkronisasi ke S3 Awan VPS, Resources Studio > Media Library, dan Question Bank. Jangan menampilkan status “berhasil” sebelum backend mengonfirmasi.
- Semua upload file harus melalui storage service S3 Awan VPS yang sudah dikonfigurasi. Database menyimpan metadata, relasi, key/object ID, checksum, ukuran, MIME, status, owner, dan provenance; jangan menyimpan binary besar ke kolom PostgreSQL.
- Setelah publish, asset/materi harus muncul di Media Library dan soal harus masuk ke Question Bank melalui alur integrasi yang sudah ada. Hindari duplikasi file/soal saat retry.
- Gunakan signed URL/otorisasi akses untuk file privat. Jangan mengekspos S3 secret atau credential di browser.
- Jangan membuat bucket baru atau mengganti nama bucket. Temukan konfigurasi bucket yang sudah aktif.

## 8. PANEL KANAN & MANABI SENSEI
- Panel kanan mengikuti komponen Class Hiragana/Dokkai.
- Manabi Sensei adalah AI tutor bernama “マナビ先生”.
- Konteks percakapan dapat mencakup materi/pola grammar, contoh yang sedang dipilih, level/ujian, dan soal aktif yang boleh diakses.
- Siswa dapat bertanya: jelaskan pola, bedakan pola mirip, buat contoh, jelaskan kesalahan, ringkas materi, atau bantu pahami soal.
- Tutor tidak boleh membocorkan answer key saat mode ujian yang melarangnya.
- Gunakan layanan AI/chat eksisting; jangan membuat API key baru atau mengirim data sensitif yang tidak diperlukan.
- Jika AI tidak tersedia, tampilkan error/retry yang jelas dan pertahankan materi.

## 9. LANGUAGE SWITCHER & HIRAGANA
- Pertahankan Language Switcher global.
- Terjemahan hanya pada teks/seleksi yang diminta user atau pada mode terjemahan yang telah disediakan.
- Bahasa sumber Jepang tetap utuh; terjemahan ditampilkan terpisah.
- Pertahankan Hiragana toggle eksisting, state dan perilakunya. Pastikan toggle dapat diakses dari toolbar Class dan tidak merusak layout.
- Preferensi user boleh disimpan menggunakan mekanisme preference yang sudah ada.

## 10. STORAGE, MEDIA LIBRARY, QUESTION BANK
- Telusuri alur upload eksisting dari UI hingga backend, worker, S3, Media Library, dan Question Bank.
- Gunakan kembali service, schema, queue, callback, dan permission yang sudah ada.
- S3 menyimpan file asli dan hasil turunan yang memang diperlukan. PostgreSQL menyimpan metadata dan relasi.
- Gunakan checksum/content hash untuk deteksi duplikasi jika pola ini tersedia.
- Publish transaction harus konsisten: jangan mengklaim sukses parsial sebagai sukses total.
- Jika upload S3 sukses tetapi sinkronisasi katalog gagal, tampilkan status parsial/retry yang aman; jangan mengunggah ulang objek yang sama tanpa kebutuhan.
- Simpan provenance dan relasi kelas, modul, pertemuan, materi, soal, dan asset.
- Siswa hanya dapat mengakses asset yang sudah dipublikasikan dan diizinkan.

## 11. DESIGN SYSTEM
Ikuti mockup:
- Momiji/Japanese seasonal theme, putih/cream, merah MANABI, aksen merah muda lembut, hijau hanya untuk status sukses.
- Kontras teks harus terbaca dan memenuhi aksesibilitas.
- Sidebar/header mengikuti design system aplikasi, jangan menduplikasi shell.
- Card radius lembut, shadow ringan, spacing konsisten.
- Roadmap hide/unhide dengan transisi ringan dan layout responsif.
- Panel kanan dapat collapse bila ruang layar terbatas.
- Jangan meniru teks dummy atau angka statistik pada mockup sebagai data produksi.
- Gunakan ikon dari library yang sudah dipakai project; jangan menambah dependency tanpa alasan.

## 12. DATA MODEL & API
Audit schema terlebih dahulu. Jangan membuat migration bila struktur yang ada sudah cukup.
Jika perlu perubahan, buat migration backward-compatible, dokumentasikan dampak, dan minta persetujuan sebelum perubahan berisiko.
Entitas konseptual: grammar course, program/level, theme, module, lesson/session, content block, grammar pattern, example, practice set, question, answer choice, explanation, attempt, schedule, asset, publication status.
Pisahkan metadata JLPT dan JFT dengan benar.
API harus memvalidasi role, ownership, status publish, program/level, dan relasi asset.
Jangan hardcode IDs atau URL asset.

## 13. IMPLEMENTATION PHASES
Phase 0 — Audit & baseline:
- inspect git status, routes, components, API, schema, worker, storage, role, tests.
- capture current behavior and identify reusable Class/Hiragana/Dokkai components.
Phase 1 — Shared Class layout:
- reuse/refactor shared class shell, collapsible roadmap, tabs, right panel, progress header.
- ensure existing Hiragana/Dokkai/Choukai behavior is unchanged.
Phase 2 — Grammar Hub and Grammar Learning:
- implement filters, roadmap, lesson content, schedules, hiragana toggle, translation, audio reader.
Phase 3 — Grammar Practice:
- add JLPT/JFT filters, roadmap, question rendering and existing assessment integration.
Phase 4 — Teacher content management:
- add authorized teacher/admin workflow, manual entry, PDF extraction, audio/image assets, draft/review/publish.
Phase 5 — Integrations:
- S3, Media Library, Question Bank, Manabi Sensei, translation, calendar, using existing services.
Phase 6 — QA, accessibility, regression, handover.

At each phase:
- report changed files and why;
- run focused tests;
- do not proceed to risky schema/infrastructure changes without approval;
- keep application buildable.

## 14. REQUIRED TESTS / ACCEPTANCE
- Student cannot see or call teacher-only create/edit/delete/publish endpoints.
- Teacher/admin can create draft and publish subject to permissions.
- Manual text entry and PDF import/extraction both work.
- Existing audio upload/record/import workflow remains operational.
- Images/audio/PDF land in existing S3 bucket; metadata references are persisted.
- Published content appears in Media Library; questions appear in Question Bank exactly once.
- Retry does not duplicate assets, questions, or publications.
- Grammar Learning roadmap collapses/expands and active lesson remains selected.
- Grammar Practice roadmap collapses/expands and active exercise remains selected.
- Both Class pages share consistent tabs, right panel, Manabi Sensei, and responsive behavior.
- JLPT levels N5–N1 filter correctly; JFT path uses JFT data and does not fake JLPT levels.
- Hiragana hide/unhide works.
- Language Switcher translates selected text without replacing source.
- Audio Reader/TTS works with available languages/voices and preserves playback controls.
- Progress, schedule, attempts, and results persist via existing APIs.
- No regression to Hiragana, Dokkai, Choukai, Question Bank, Media Library, authentication, or upload processing.
- Verify keyboard access, focus state, contrast, loading, empty, error, and retry states.

## 15. HANDOVER
Provide:
1. Audit report and architecture map.
2. Routes/screens changed.
3. Shared components reused/created.
4. API/schema changes (if any) and migration notes.
5. S3 → Media Library → Question Bank flow.
6. Role/permission matrix.
7. Test results and known limitations.
8. Deployment instructions, but do not deploy or alter VPS without approval.
9. Screenshot of each completed screen separately.
10. Explicit list of items not implemented and why.

Implement incrementally. Do not claim completion for untested features. The existing MANABI ecosystem is the source of truth.
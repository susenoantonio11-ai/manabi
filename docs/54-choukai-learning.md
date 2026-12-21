# 54. Choukai Learning 聴解: pusat listening praktis (user 2026-12-21)

Paket: `~/Downloads/MANABI_Choukai_Learning_Package` (salinan di `docs/design/choukai-learning`, mockup
`design-reference/MANABI_Choukai_Learning_Mockup.png`). User: kerjakan dengan memperhatikan memori proyek, dan nama
menu sidebar TIDAK diubah (menu tetap "Choukai", sidebar tidak disentuh). Aturan proyek menang atas mockup.

## Posisi
Choukai Learning = pusat listening PRAKTIS untuk komunikasi, kehidupan sehari-hari, dan tempat kerja. Bukan simulasi
JLPT. Listening JLPT keluar dari Choukai Learning:
- Paket listening JLPT (template Mondai, Learning Mode, Exam Mode) = `/course/jlpt/choukai`
  (`choukai-materials.tsx`, breadcrumb Course › Persiapan & Simulasi Ujian JLPT › Paket Listening JLPT). JLPT Hub modul
  聴解 menaut ke sini (`?level=N`). Tautan lama `/practice/choukai?material=ID` diteruskan ke sini.
- Latihan soal 聴解 per level (Learning Materials) tetap di Choukai Practice `/practice/choukai/practice`.

## Rute dan isi `/practice/choukai/learning` (`components/choukai/choukai-learning-center.tsx`)
SceneBanner tetap (judul "Choukai Learning" 聴解 hanya di banner, `MODULE_BANNERS`), Back + breadcrumb, tab
Overview / Materials / My Progress / History (`?tab=`), kolom kanan: Progres Choukai (cincin %), Lanjutkan Belajar,
Aktivitas Terbaru, Tingkatkan Skill.
- Overview: kartu "Listen, Understand, and Communicate." + 4 fitur, Kategori Choukai Learning (enam kartu dengan jumlah
  materi nyata), Pilih Level Pembelajaran (Pemula N5–N4, Menengah N3, Menengah Lanjut N2, Lanjutan N1), Materi
  Rekomendasi (paket yang belum dibuka), tautan ke kursus Introduce to Japanese.
- Materials: cari + filter kategori (`?cat=`), level (`?stage=`), durasi. Kategori kosong = status kosong jujur.
- My Progress: progres per kategori. History: semua sesi Learning/Exam Mode learner.
- Materi dibuka di kelas Choukai Learning yang sudah ada (`/practice/choukai/learning/class`, ClassShell, docs/53).

## Enam kategori (`lib/choukai-categories.ts`)
Daily Conversation 日常会話, Situational Listening 場面別聴解, Workplace Japanese 職場の日本語, Video Listening 動画聴解,
Practical Japanese 実用日本語, Listening Practice 聴解練習.
Tanpa skema baru (paket: backend dipertahankan): kategori dibaca dari metadata paket yang dipublish. Admin menulis nama
kategori (Inggris atau Jepang, mis. "Daily Conversation" atau 日常会話) di judul, deskripsi, atau sumber materi di
Content Studio, atau di judul template Choukai. Paket tanpa nama kategori = paket JLPT. Pola sama dengan kategori JFT
("JFT" di judul/folder). Tidak pernah menebak.

## Level
Data level yang ada hanya `jlpt_level` paket. Tidak ditulis padanan CEFR (A1, B1, ...): menurut jlpt.jp padanan CEFR
pada laporan skor JLPT bergantung pada skor, bukan hanya level (https://www.jlpt.jp/e/about/cefr_reference.html).

## Data (nyata saja, tanpa backend baru)
- Katalog: `GET /choukai/catalog` (paket yang dipublish).
- Riwayat/progres: `GET /choukai/exams/{id}/attempts` (sesi selesai) dan, hanya untuk paket yang di katalog
  `learning_in_progress`, `POST /choukai/exams/{id}/attempts {mode:"learning", restart:false}` yang MENGEMBALIKAN sesi
  berjalan (backend tidak membuat sesi baru bila ada yang berjalan). Selesai = Exam Mode dikumpulkan atau semua soal
  Learning Mode dijawab.

## Introduce to Japanese
Kursus Introduce to Japanese tidak punya record course/module/lesson di database; kurikulumnya ada di
`lib/intro-curriculum.ts`. Modul yang cocok untuk listening pemula = m1 "Dasar & Budaya Jepang" (pelajarannya masih
"Segera"). Choukai Learning menaut ke `/course/introduce-to-japanese`; tidak ada ID yang dikarang.

## Keamanan dan hak cipta
Learner hanya memutar dan belajar. Upload/edit/publish tetap di Content Studio (admin, dijaga backend). Peran yang ada
hanya learner/admin (Teacher/Official belum ada di backend). Audio lewat `/api/media` seperti sebelumnya.
Riset video bebas hak cipta (prompt 03) belum dikerjakan di sini: tidak ada video eksternal yang di-ingest.

## Uji
`e2e/choukai-learning.mjs` (lokal, backend + Postgres nyata + mp3 asli, layar 1440 dan 390).

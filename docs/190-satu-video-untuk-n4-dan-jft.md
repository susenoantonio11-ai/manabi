# 190. Satu video Sensei per pola untuk kelas JLPT dan kelas JFT

Permintaan user 2026-12-28 17:19 WIB, disetujui 20:48 WIB: pola kalimat JFT A2 banyak yang sama dengan pola N4, jadi videonya tidak
boleh dibuat dua kali. Video yang sama harus bisa dibuka dari kelas N4 dan dari kelas JFT, mengikuti materi masing-masing.

## Cara kerjanya

Video, naskah, papan, subtitle, dan sulih suara menempel ke **pola** (`grammar:<id>`), bukan ke kelas. Kelas JFT hanya menunjuk pola
yang sama, jadi tidak ada berkas atau pola kedua.

| | Kelas Grammar JLPT | Kelas Grammar JFT |
|---|---|---|
| Alamat, urutan, progres, catatan | milik kelas JLPT | milik kelas JFT |
| Video Sensei, papan, subtitle, sulih suara | satu, kunci `grammar:<id>` | sama |
| Label level di papan | N4 | JFT A2 (`ExplainTarget.level`) |

1. **Pelajaran JFT bawaan** (`lib/jft-curriculum.ts`): pelajaran yang polanya sama dengan pola kelas JLPT menuliskannya di `same`
   (～たいです, ～てください, ～てもいいですか, ～てはいけません). Kelas mencari pola itu dan menambah kuncinya sesudah kunci pelajarannya
   sendiri, jadi pembahasan milik pelajaran JFT tetap didahulukan. Kunci terakhir tetap kunci pelajaran, supaya catatan siswa tidak pindah.
2. **Pola lain**: akun official mencentangnya di Tambah Materi > Video Sensei, program JFT, bagian "Pola N… yang dipakai juga di JFT …"
   (`components/class/jft-share.tsx`, `POST /admin/explainers/jft-patterns`). Daftarnya sama dengan kelas Grammar level itu (docs/147),
   pola yang sudah punya video bertanda ▶. Simpan lalu Tersimpan. Pola yang dicentang (`grammar_patterns.in_jft`) menjadi modul
   "Pola Tambahan" di kelas Grammar JFT, urut menurut buku 文法 N4. Isi satu pola baru dimuat saat pelajarannya dibuka.
3. Tanda JFT tidak lagi hilang saat polanya diedit dari program JLPT (`lesson_pattern.edit`). Melepasnya hanya lewat daftar itu.

## Batas

- JFT-Basic dan JLPT tidak punya kesetaraan resmi. Pola tidak pernah dicentang otomatis, dan Claude tidak mencentangnya atas nama user.
- Pola tambahan belum punya latihan bergaya JFT. Soalnya dibuat terpisah dan diperiksa akun official.
- Naskah video buku 文法 N4 tidak menyebut "N4" atau "JLPT". Video buatan sendiri yang menyebutnya akan terdengar begitu juga di kelas JFT.

## Tes

- `backend/tests/test_lesson_pattern.py`: tanda JFT dipasang, dilepas, tidak hilang saat diedit, hanya akun official.
- `e2e/jft-shared-video.mjs` (AI_PROVIDER=mock, STUDENT_PORTAL_GATE=false, akun demo admin), sampai 360 px.

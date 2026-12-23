# 81. Jenis materi video Sensei (user 2026-12-23)

Permintaan user: jenis materi di Add Material dilengkapi (Reading belum ada), dan tiap jenis punya kode tetap.

| Kode | Jenis | Dipilih dari | Bisa ditulis baru |
|---|---|---|---|
| BP | Bunpou 文法 | daftar pola per level (docs/80), pola JFT | ya |
| KJ | Kanji 漢字 | Kanji Library per level | tidak |
| KK | Kosakata 語彙 | database kosakata per level, kelas JFT | ya, sebagai tema |
| DK | Dokkai 読解 | bacaan Question Bank, berita Dokkai, kelas JFT | ya |
| CK | Choukai 聴解 | soal Choukai terbit yang berkunci | ya |
| KW | Kaiwa 会話 | tulisan guru per situasi | ya |
| (menunggu user) | Huruf dasar | pertemuan Introduce to Japanese | ya |

Soal Question Bank tetap ada sebagai pilihan tambahan di program JLPT, tanpa kode. Usulan kode Huruf dasar adalah HD, belum dijawab user.

## Aturan
- Kode hanya di `MATERIAL_CODES` (`frontend/src/lib/material-types.ts`). Tampil di pemilih, kartu sumber, daftar naskah, daftar video, dan halaman siswa.
- Kedua kartu (naskah AI dan HeyGen) memakai satu pilihan yang sama: `material-pick.tsx`, pola tetap `lesson-pattern.tsx`.
- Materi tulisan guru ada di tabel `lesson_topics`, kunci `topic:<id>`. Kunci baru lain: `passage:<id>` dan `vocab:<id>`.
- Di kartu HeyGen isinya opsional. Di kartu naskah AI teks atau daftar katanya wajib ada, dan alasannya selalu ditulis.
- Jenis bacaan (短文, 中文, 長文, 情報検索) adalah perkiraan dari panjang teks. Bacaan yang levelnya belum diisi ditandai, tidak ditebak.
- Siswa melihat materi tulisan guru hanya setelah naskah atau videonya disetujui: `GET /study/explainers/lessons`, kartu "Materi dari Sensei" di Dokkai, Choukai, Vocabulary, JFT, dan Introduce to Japanese, kelas di `/course/lesson`.
- Pembahasan bacaan di kelas Dokkai baru dipakai setelah semua soal bacaan itu dijawab, karena isinya membuka kunci.

Uji: `backend/tests/test_lesson_material.py`, `e2e/material-types.mjs`.

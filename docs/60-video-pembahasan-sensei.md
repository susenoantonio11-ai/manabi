# 60. Video pembahasan マナビ先生 di Kelas Virtual

Keputusan user 2026-12-22. Fitur tetap dan sama di semua Kelas Virtual. Grammar hanya materi sampel pertama.

## Cara kerja

1. Guru/official/admin membuka Add Material, bagian "Video Pembahasan Sensei". Tombol Tambah Materi di halaman kelas membawa materi yang sedang dibuka (`?explain=<kunci>`).
2. Backend menyusun materi dari database (`build_source`), lalu AI menulis naskah satu kali per mode, berisi tiga bahasa sekaligus.
3. Pemeriksaan otomatis (`check`): nomor contoh/soal harus ada, jawaban harus sama dengan kunci Question Bank, ketiga bahasa terisi, kalimat Jepang yang tidak ada di materi ditandai.
4. Admin mengedit, memutar pratinjau, lalu menyetujui. Naskah dengan tanda salah tidak bisa disetujui.
5. Siswa memutar naskah di tab Pembahasan. Tidak ada token AI yang dipakai saat memutar.

Bukan file video. Naskah diputar langsung di browser oleh React, jadi bahasa dan mode bisa diganti kapan saja.

## Kunci materi

| Kunci | Halaman kelas | Sumber isi |
| --- | --- | --- |
| `grammar:<id>` | Grammar Learning | Grammar Library + soal Question Bank tertaut (maks. 3, kunci terverifikasi didahulukan) |
| `question:<id>` | Grammar, Kanji, Dokkai, Choukai Practice | Question Bank |
| `choukai:<id>` | Choukai Learning | Soal Question Bank hasil publish Choukai |
| `kanji:<huruf>` | Kanji Learning | Kanji Library |
| `lesson:intro-<id>`, `lesson:jft-<kelas>-<id>` | Introduce to Japanese, JFT | Kurikulum di kode |
| `article:<revisi>` | Dokkai Articles | Berita Wikinews di kode |

Pembahasan soal terkunci sampai siswa menjawab soalnya. Bila kunci di Question Bank berubah, naskah lama otomatis tidak ditayangkan.

## Data dan API

Tabel `lesson_explainers` (migrasi `b8d0f2a4c6e7`, hanya menambah tabel). Status: generating, review, approved, rejected, failed, archived. Satu naskah approved per materi dan mode.

- Siswa: `GET /study/explainers?key=...` hanya mengirim naskah approved.
- Admin: `/admin/explainers` (buat, daftar, edit, setujui, tolak, hapus), semuanya `AdminUser`. Siswa mendapat 403.

Pemakaian token tersimpan di kolom `tokens_in` dan `tokens_out`, juga di log `ai.usage` dengan purpose `explainer`.

## Suara

Bagian Jepang dibacakan VOICEVOX (mulut mengikuti bunyi audio), termasuk kata Jepang di tengah penjelasan Indonesia/Inggris. Penjelasan Indonesia dan Inggris memakai suara browser. Perangkat tanpa suara bahasa itu tetap menampilkan teks dan UI menyebutkannya. Audio tidak disimpan ke S3 karena VOICEVOX berjalan di server sendiri tanpa token.

## Batasan

- Role yang ada hanya learner dan admin, jadi guru dan official memakai akun admin.
- Question Bank hanya menyimpan kunci di tanda ★. Urutan lengkap soal susun kalimat ditulis AI dan harus diperiksa peninjau.
- Ekspor MP4 belum dibuat.

Tes: `backend/tests/test_explainers.py`, `e2e/explainer.mjs`.

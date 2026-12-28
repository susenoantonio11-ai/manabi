# 198. Satu pintu paket simulasi: ganti isi paket, JFT dan JLPT N5 sampai N1

Diminta user 2026-12-29 06:20 WIB (ganti isi) dan 06:23 WIB (satu pintu untuk semua ujian), melengkapi docs/193.

## Masalah

Paket simulasi dari ZIP tidak pernah ditimpa bila namanya sudah ada. Setelah cara bertanya soalnya dibetulkan di luar situs,
15 paket yang sudah terunggah tidak bisa diperbarui: tidak ada tombol hapus atau ganti di bagian "Paket simulasi".

## Yang dibuat

- Tambah Materi > Semua materi > "Paket simulasi" punya tombol kedua, **Ganti isi paket (ZIP)** (`pack-section.tsx`, `exam-packs-swap`).
  Tombol unggah biasa tidak berubah: nama yang sudah ada tetap tidak ditimpa.
- Server (`exam_pack._replace`): paket yang namanya sama diperbarui **di tempatnya**. Baris soalnya tetap, hanya teks, pilihan,
  kunci, pembahasan, arti, gambar, dan potongan audionya yang diganti. Jadi nomor soal, riwayat siswa, dan tautan lama tidak putus,
  dan tidak ada paket, soal, atau audio kedua. Berkas gambar dan audio yang sama tidak disimpan dua kali.
- Jumlah soal harus sama. Kalau berbeda, paketnya ditolak (409) dan isi lama tetap.
- Paket di ZIP yang namanya belum ada tetap masuk sebagai paket baru.
- Hanya paket dari ZIP (`exam-pack:`) yang bisa diganti, koleksi Question Bank lain dengan nama yang sama ditolak.
- Setiap soal mendapat revisi "Isi paket ... diganti", jadi isi lama masih terlihat di riwayat soalnya.

## Satu pintu untuk JFT dan JLPT

Bagian "Paket simulasi" yang sama menerima paket JLPT N5 sampai N1. Satu ZIP boleh memuat paket beberapa ujian dan level.

| | JFT | JLPT |
|---|---|---|
| `exam` | `jft` | `jlpt` |
| `level` | hanya letak rak | 1 sampai 5, wajib sama dengan namanya |
| Nama paket | memuat `JFT`, mis. `JFT.Simulasi.0001` | diawali `JLPT.N4.` (sesuai level), mis. `JLPT.N4.Simulasi.0001`, tanpa kata JFT |
| Rak Question Bank | Persiapan & Simulasi Ujian JFT > Simulasi | Persiapan & Simulasi Ujian JLPT > Simulasi N4 |
| Folder audio | `JFT-choukai-Simulasi` | `JLPT-N4-choukai-Simulasi` (satu per level) |
| `kind` soal | `question_kind.JFT` | `question_kind.JLPT` (kanji_reading, orthography, context, paraphrase, usage, fill_blank, sentence_order, text_grammar, comprehension, integrated, info_retrieval, listening_task, listening_point, listening_summary, listening_utterance, quick_response, listening_integrated) |

- Nama menentukan ujiannya di seluruh situs (`exam_program`), jadi nama yang tidak cocok dengan ujian atau levelnya ditolak (422).
- Paket JLPT langsung terdaftar di daftar paket Simulasi JLPT levelnya. Paket yang dipilih atau "Paket berikutnya" dikerjakan UTUH,
  dengan waktu tiap kertas menurut jumlah soalnya (`exam_setup.build`). Ini hanya berlaku untuk paket dari ZIP: koleksi dan materi
  JLPT lain tetap disusun menurut format ujian, dan "Susun otomatis" tidak berubah.
- Mengganti isi paket JLPT tidak bisa memindahkannya ke level lain (409).

## Batas

- Hanya akun official. Claude tidak mengunggah atau mengganti atas nama user.
- Siswa yang sedang mengerjakan paket itu melihat isi baru pada soal yang dibukanya sesudah penggantian.

## Uji

- `backend/tests/test_exam_pack.py::test_replace_updates_the_same_questions_in_place`
- `backend/tests/test_exam_pack.py::test_one_door_also_takes_jlpt_packs_per_level`
- `PACK=paket.zip node e2e/exam-pack.mjs` (1440, 390, 360)

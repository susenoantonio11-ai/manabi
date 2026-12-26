# 131. Tambah Materi sebagai pusat kendali materi

Diminta user 2026-12-26 06:45 WIB: tombol proses saat impor tidak ada, desainnya disamakan dengan identitas terbaru, fitur lama
dipertahankan, dan ditambah kuis yang ditulis dengan bantuan AI lalu ditinjau dan diterbitkan.

## Yang salah sebelumnya
"Simpan draft" mengunggah lalu langsung memproses tanpa memberi tahu, dan materi yang baru terunggah (misalnya dari Media Library)
tidak bisa diproses dari halaman ini.

## Empat meja (`?section=`)
| Meja | Isi |
|---|---|
| 教材 Materi (bawaan) | bahan, tujuan, jenis, isi, cara membaca, lalu kartu 教材票 dengan langkah Proses, Tinjau, Terbitkan |
| 問題 Soal dan kuis (`quiz`) | AI menulis soal, admin meninjau, terbit, tarik. `&quiz=<id>` membuka satu kuis |
| 動画 Video Sensei (`explainer`) | buat, tinjau, dan tayangkan video Sensei dan Papan bersuara, desainnya di docs/133 |
| 管理 Semua materi (`all`) | yang menunggu admin, persediaan soal per level dan kelas, daftar materi dan kuis |

## Proses
- `POST /content-studio/items/{id}/process` hanya dipanggil dari tombol Proses. `again: true` = Proses ulang, membuat job baru.
  Soal yang sudah disetujui tetap ada, tinjauan memakai job terbaru. Audio yang sudah ditranskripsi tidak diulang.
- Tinjauan memakai `/imports/candidates/*` yang sudah ada. Saran jawaban AI tidak dianggap pasti sebelum diklik admin.

## Kuis (`/admin/quizzes`, khusus admin)
- Tabel `quiz_drafts`, mesin `services/quiz_service.py`, jenis soal dan instruksi `ai/quiz.py`.
- Ditulis per empat soal dan disimpan setiap kali selesai. Setelah itu AI mengerjakan soalnya tanpa kunci: cocok, atau "Periksa kuncinya".
- Centang "Sudah saya periksa semua" menandai semua soal yang belum terbit dengan satu klik, klik lagi membatalkannya. Soal yang isinya salah tidak ikut, soal yang kuncinya diragukan ikut dan jumlahnya ditulis. Menerbitkan tetap tombol sendiri.
- Mengubah soal menghapus hasil pemeriksaan kunci. Soal yang salah bentuk tidak bisa terbit, alasannya tertulis di soalnya.
- Choukai: audio dibuat server (VOICEVOX) setelah naskahnya diperiksa, tanpa saldo HeyGen.
- Terbit = masuk Question Bank dengan kunci terverifikasi admin, lalu ke Persiapan, latihan kelas, dan ujian. Bisa ditarik lagi.

## Tes
`backend/tests/test_quizzes.py`, `test_content_studio.py::test_process_again_only_when_asked`, `e2e/add-material.mjs` (AI_PROVIDER=mock).

# 178. Halaman daftar Question Bank dihapus

Diminta user 2026-12-28 16:06 WIB: halaman lama `/resources/question-bank` dihapus bila tidak berdampak pada bank soal MANABI di Smart
Exam Room, dan semua tautannya dialihkan ke alur kerja sekarang.

## Kenapa bank soal tidak terpengaruh

Halaman itu hanya layar pengelolaan. Soalnya ada di database, dan `/exam` menghitung serta mengambilnya langsung dari server
(`exam_stock.py`, `exam_setup.py`). Tabel, layanan, dan API `/question-bank/*` tidak diubah. Penyesuaian Media Library juga berjalan dari
katalog materi, jadi tidak bergantung pada halaman yang dibuka.

## Pengganti

| Dulu | Sekarang |
| --- | --- |
| `/resources/question-bank` | dialihkan ke `/course/add-material?section=all` |
| `/resources/question-bank/questions/new` | dialihkan ke `/course/add-material?section=quiz` |
| Laporan soal dari siswa | paling atas di Tambah Materi > Semua materi (`report-section.tsx`), hanya tampil bila ada laporan |
| Menu profil akun official "Question Bank" | "Tambah Materi" |
| Kartu Question Bank di Ruang kendali | dihapus, persediaan soal dan laporan membuka Semua materi |
| "Buka di Question Bank" di Content Studio | "Terbitkan di Tambah Materi", langsung ke materinya |

Alamat tujuan hanya di `frontend/src/lib/question-links.ts`.

## Yang tetap ada

Halaman satu soal `/resources/question-bank/questions/[id]` dan `/edit`: satu-satunya tempat membetulkan teks dan kunci soal yang sudah
terbit, dibuka dari laporan siswa, Penjelasan jawaban, kuis yang sudah terbit, dan tinjauan impor.

## Yang tidak punya layar lagi

API-nya tetap ada, tetapi tidak ada tombolnya: menyusun folder, memindahkan, riwayat kirim, menghapus permanen beserta berkas sumbernya, dan
mengirim koleksi soal manual yang belum pernah terbit ke siswa.

Dijaga `e2e/question-bank-gone.mjs` sampai 360 px.

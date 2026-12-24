# 104. Buku soal terenkripsi dan Simulasi JFT (DITUNDA, belum di-merge)

Status 2026-12-24: user menunda pekerjaan JFT dan akan menugaskannya lagi di akhir proyek. Semua kode ada di branch
`claude/project-thread-kwsdpq`, belum di main dan belum tayang.

## Yang sudah dibuat
- Enkripsi isi: `app/core/content_crypto.py` (AES-256-GCM, kunci `CONTENT_ENCRYPTION_KEY`), kolom tersegel `app/db/sealed.py`.
  Tersegel: PDF, gambar, audio, kunci jawaban, hasil baca mentah. Tidak tersegel: teks soal dan pilihan yang sudah disetujui, jawaban siswa.
- Buku soal: `services/exam_books.py` (unggah per potongan 48 MB, PDF sampai 1.500 halaman dipecah per 40 halaman), paket ZIP
  `manabi-exam-pack/1` (`services/exam_pack.py`), migrasi `e6a8c0d2f4b3`.
- Simulasi: `services/jft_exam_service.py`, 4 bagian, satu waktu 60 menit, menyimak tidak bisa mundur, audio 2 kali, hasil hanya persentase.
  Bentuk ujian: https://www.jpf.go.jp/jft-basic/e/about/index.html
- Halaman admin `/resources/exam-books`, persiapan dan ruang simulasi (`components/exam/jft-*.tsx`), uji `e2e/jft-simulation.mjs`.
- `deploy/manabi-deploy.sh` membuat kunci enkripsi sekali di server. Kunci wajib punya salinan di luar server.

## Yang belum
- Uji impor paket 50 soal dari thread lain, PDF buatan sendiri 1.000 halaman (waktu dan memori), dan tangkapan layar akhir.
- Aturan CLAUDE.md, PR, CI, merge, pemeriksaan di situs. Nomor migrasi dan dokumen perlu dicocokkan dengan main saat dilanjutkan.
- Menunggu PDF dan audio dari user beserta kepastian hak pakai: penyesuaian tata letak buku, kunci di halaman belakang, audio per nomor.
- Isi soal, PDF, paket ZIP, dan kunci enkripsi tidak boleh masuk repo karena repo ini publik.

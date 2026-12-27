# 157. Halaman promosi Smart Exam Room

Diminta user 2026-12-27 13:36 WIB, desain disetujui 13:52 WIB ("setuju halaman baru Smart Exam Room"), nama di 受験票 13:53 WIB.

## Yang berubah

`/exam` tetap satu alamat, isinya mengikuti siapa yang membukanya.

| Pembuka | Yang tampil |
| --- | --- |
| Tamu yang membuka menu Smart Exam Room | Halaman promosi penuh: ruang ujian dari meja sendiri, empat kartu, jatah waktu, ruang yang asli, suara, jalan pulang nomor kuning, hasil, Ruang Belajar, gerbang sekolah |
| Siswa | Kartu ujian tetap di atas, lalu lembar jawaban dan tujuan, baru penjelasan ruangnya tanpa layar pertama, empat kartu, dan jalan pulang |
| Tamu dari tautan yang membawa pilihan (`?type=`, `?level=`, `?category=`, `?exam=`, `?open=`) | Sama seperti siswa, supaya kartu yang dituju langsung terlihat. Tombolnya menuju login |

- Tombol utama tamu menuju pendaftaran. Tombol masuk ruang ujian tetap hanya di kartu ujian (aturan 103).
- 受験票 di meja bernama "Manabi" di semua bahasa.
- Batang waktu bisa ditekan: jam menulis jatah detik satu soal, "Latih bagian ini saja" mengisi kartu ujian dengan bagian itu. Angkanya dari `exam-format.ts`.
- Contoh soal per kelas dan Studio Choukai tidak dihapus, pindah ke `/exam?tab=samples` (tamu juga bisa). Jalannya dari menu alat di atas kartu dan dari bagian mendengar, alamatnya lewat `examSamplesHref()`.

## Berkas

- `frontend/src/components/exam/promo/`: `exam-promo.tsx`, `exam-promo-text.ts` (id, en, ja), `exam-promo.css`, `shots.ts` (ukuran gambar).
- Dasar gayanya `.smr` dari halaman promosi Smart Classroom (docs/154), jadi kedua halaman satu keluarga.
- Gambar ruang di `frontend/public/exam/promo/` diambil dari ruang yang sebenarnya dengan soal contoh, lewat `e2e/capture-exam-promo.mjs`. Tampilan ruang berubah = ambil ulang gambarnya.

## Yang sengaja tidak dijanjikan

- Alasan setiap jawaban salah, karena baru ada untuk soal yang penjelasannya sudah disetujui (aturan 105). Yang ditulis hanya jalan ke pelajaran dan mengerjakan lagi.
- Jumlah soal, jumlah siswa, testimoni, dan harga.

Level yang belum punya soal tetap jujur di kartu ujian: tombolnya mati dengan alasan tertulis.

## Pemeriksaan

`e2e/exam-promo.mjs` (tamu dan siswa, tiga bahasa, 1920 sampai 360 px) dan `e2e/exam-room.mjs`.

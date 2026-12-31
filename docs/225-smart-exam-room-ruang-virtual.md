# 225. Smart Exam Room sebagai ruang ujian virtual

Diminta user 2026-12-31 (20:22 sampai 21:08 WIB "kerjakan. replace halaman Smart Exam room sekarang dengan design baru ini", papan atas dihapus 21:58 WIB).

## Isi halaman `/exam`

Satu alamat berisi dua halaman yang digulung, dengan baris navy menempel di atas (Kembali, breadcrumb, tombol 1 dan 2):

1. **Ruang ujian**: ruang neon dari gambar user, plafon putih yang sama dengan ruang terang Smart Classroom, tanpa papan nama di atas layar. Tiga layar: persiapan (gambaran, aturan, susunan soal, cara mengerjakan, perangkat, tips), pintu ujian (empat kategori, waktu, jumlah soal, cek sebelum ujian, tombol masuk), dan ruang serta keamanan.
2. **Question Bank Analytics**: latar cyan `#aef2f9`, kanvas gelap menindih di atasnya, dipisah jarak putih tipis (28 px, ponsel 18 px). Angkanya tetap dari `exam_stock.py`. Pilihan level untuk pengunjung ada di bawahnya, khusus akun official.

Pengingat ujian, video promosi, papan ruang, lembar jawaban, dan jadwal lama dihapus dari halaman ini. Riwayat, contoh soal, pengaturan ujian, dan latihan cepat dibuka dari "Gambaran Ujian" di layar kiri. Tanggal ujian tetap di My Learning.

## Pengaturan ujian

Tombol "Pengaturan Ujian" mengganti isi ruang yang sama dengan lima layar: Ujian dan Level, Paket Soal, Waktu dan Suara, Bantuan dan Jawaban, Keamanan Ujian. Semua pilihan lama tetap ada. Simpan lalu Tersimpan, dan masuk ujian hanya dari layar depan. Selama ada perubahan yang belum disimpan, pintunya terkunci.

## Cek sebelum ujian

Semuanya sungguhan (`use-checks.ts`): bel uji suara, koneksi diukur ke server, kemampuan perangkat, dan layar penuh. Yang gagal ditulis apa adanya.

## Anti-cheat

- Memantau pindah tab atau jendela dan keluar dari layar penuh, memblokir salin, tempel, dan cetak. Batas pelanggaran dan akibatnya dipilih di Keamanan Ujian.
- Siswa bebas mematikannya di Persiapan dan Kuis. Untuk Ujian Kelas dan Simulasi hanya akun official, dijaga server (`exam_guard.py`).
- Catatannya disimpan di server (`practice_sessions.guard_log`) dan tampil di hasil.
- Halaman menulis dengan jujur bahwa HP kedua atau orang lain di ruangan tidak terdeteksi.
- Ruang contoh tidak dibuka dalam tampilan penuh, supaya tanda "Ruang contoh" selalu terlihat.

## Kode

`frontend/src/components/exam/virtual/` (`stage.tsx` untuk 1200 px ke atas, `narrow.tsx` di bawahnya), `exam-guard.tsx`, gambar di `frontend/public/exam/room/`. Tempat video `exam-promo` tidak dipakai lagi.

Dijaga `e2e/exam-room.mjs`, `e2e/exam-setup.mjs`, `e2e/exam-prep.mjs`, dan `e2e/exam-preview.mjs` sampai 360 px, serta `backend/tests/test_exam_setup.py`.

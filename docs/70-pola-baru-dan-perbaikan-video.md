# 70. Pola baru dari Add Material dan perbaikan kalimat video HeyGen

Permintaan user 2026-12-23 00:40 WIB: (1) kartu HeyGen dan kartu naskah AI harus punya pilihan program dan level, dan pola yang belum ada di daftar (misalnya ～てもいいですか) harus bisa ditulis lalu langsung diproses. (2) MANABI harus bisa memperbaiki kesalahan di video HeyGen yang sudah jadi, karena render ulang mengulang kesalahan yang sama.

## Pola baru
- Satu pemilih materi (`picker` di `explainer-studio.tsx`) tampil di kedua kartu dengan nilai yang sama: Program, Jenis materi, Level, Pola.
- `lesson-pattern.tsx`: tulis pola, isi dengan AI (dengan perintah guru) atau isi sendiri, periksa, simpan. Pola langsung terpilih. Pola yang sudah ada langsung dipilih tanpa duplikat dan tanpa AI.
- API `/admin/explainers/patterns` (AdminUser, `services/lesson_pattern.py`). Pola menjadi pola resmi yang terlihat siswa. Hanya pola yang ditambahkan lewat cara ini yang bisa diubah atau dihapus, dan tidak bisa dihapus selama punya naskah atau video.
- Program JFT: `grammar_patterns.in_jft`, tampil sebagai modul "Pola Tambahan" di kelas Grammar JFT.
- "Perintah tambahan untuk AI" ikut dikirim saat naskah dibuat (`request`). Isi Question Bank dan kunci tetap tidak boleh berubah.

## Video HeyGen tanpa mengisi materi (user 2026-12-23 01:50 WIB)
- Kartu HeyGen cukup butuh program, level, nama pola, dan berkas video. Tombol Unggah video menyimpan pola yang masih ditulis lalu mengunggah. Isian materi opsional. Tombol tidak pernah diam: yang kurang ditulis di dekatnya.
- Papan Pembahasan dan Smartboard diisi dari ucapan video (`video_board.build`), dengan atau tanpa naskah.
- Pola tanpa isi disimpan sebagai draf (`verification_status = needs_review`) dan belum terlihat siswa. Setelah video diproses, AI mengisi arti, rumus, penjelasan, dan contoh dari ucapan video (`lesson_pattern.fill`, latar belakang, bisa diulang lewat POST `/admin/explainer-videos/{id}/material`). AI mati tidak menghalangi video.
- Pola terlihat siswa saat videonya disetujui atau materinya disimpan admin.

## Perbaikan video
- Kartu "Perbaiki kesalahan di video" (`explainer-video-fix.tsx`): per kalimat ganti suara atau potong. Kalimat yang benar dipakai untuk suara DAN papan, jadi aturan ucapan = papan tetap terjaga. "Cara baca" hanya mengubah pembacaan.
- AI Worker (`sensei_video.revise`) bekerja di video yang latarnya sudah dihapus: batas kalimat digeser ke jeda terdekat, suara baru disamakan kerasnya, gambar bagian itu dipanjangkan atau dipendekkan mengikuti suara.
- Hasilnya video BARU (`parent_id`, `fixes`) berstatus menunggu tinjauan. Video lama tetap tayang sampai versi baru disetujui admin. Membatalkan = hapus versi baru. Ucapan versi baru didengarkan dan dicocokkan ulang seperti biasa.
- Batasan yang ditulis jujur di UI: suara pengganti adalah suara mesin MANABI, bukan suara avatar, dan mulut mengikuti rekaman asli. "Pilih semua kalimat" memberi satu suara dari awal sampai akhir.
- Salam pembuka dan penutup tidak bisa dipotong.

Tes: `backend/tests/test_lesson_pattern.py`, `backend/tests/test_explainer_fix.py`, `e2e/lesson-pattern-fix.mjs`.

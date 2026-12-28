# 193. Paket simulasi dari ZIP

Diminta user 2026-12-28 21:50 dan 21:53 WIB: simulasi lengkap JFT-Basic A2 dimasukkan ke Simulasi JFT sebagai paket bernama `JFT.Simulasi.0001` dan seterusnya, terdaftar di daftar paket simulasi, dan audio choukai dikumpulkan dalam satu folder `JFT-choukai-Simulasi`.

## Yang dibuat

- **Format paket** `manabi-exam-pack/1` (`backend/app/services/exam_pack.py`). Satu ZIP berisi `pack.json` di akar dan berkas setiap paket di `<nama paket>/img/` dan `<nama paket>/audio/`. Satu ZIP boleh memuat banyak paket.
- **Unggah** oleh akun official di Tambah Materi > Semua materi > "Paket simulasi" (`pack-section.tsx`). ZIP dikirim langsung ke object storage dengan izin unggah buku, lalu `POST /admin/exam-packs` mendaftarkannya. `GET /admin/exam-packs` memberi daftarnya.
- **Satu paket = satu koleksi Question Bank** berkunci `exam-pack:<nama>` di folder "Persiapan & Simulasi Ujian JFT / Simulasi". Soalnya langsung berstatus terverifikasi dengan kunci dari paket, lalu koleksinya diterbitkan ke Learning Materials dan Media Library seperti koleksi lain. Karena nama foldernya memuat "JFT", soalnya masuk kelompok JFT (`exam_program.is_jft`).
- **Audio** satu berkas mp3 per paket, bernama `JFT-choukai-Simulasi.0001.mp3` dan seterusnya, di folder Media Library `JFT-choukai-Simulasi`. Setiap soal mendengar menunjuk potongannya (`audio_start_ms`, `audio_end_ms`). Audio itu mendapat baris materi sendiri saat Media Library disusun, tetapi `question_sources` tetap menghitung soalnya sebagai milik paket (`PACK_KEY`), supaya paketnya tidak terbelah dua di daftar paket.
- **Pilihan bergambar** disatukan menjadi satu gambar bernomor 1, 2, 3 karena pilihan jawaban di situs berupa teks.
- **Paket yang dipilih dikerjakan utuh** (`exam_setup.build`): Simulasi JFT penuh dengan asal soal "Pilih paket" atau "Paket berikutnya" yang jatuh pada tepat satu paket memakai semua soal paket itu, dan waktunya mengikuti jumlah soal. "Susun otomatis" tidak berubah dan tetap mengikuti format ujian (sekitar 50 soal, 60 menit).

## Batas

- Nama paket yang sudah ada tidak pernah ditimpa. Untuk mengganti isinya, hapus dulu koleksinya di Semua materi.
- Isi soal, kunci, gambar, dan audio TIDAK ada di repo, tes, atau dokumen. Tes memakai soal karangan pendek.
- Claude tidak mengunggah atas nama user.
- Ujian resmi JFT-Basic berisi sekitar 50 soal. Paket 60 soal adalah latihan MANABI dan selalu ditulis sebagai latihan, nilai 10 sampai 250 tidak ditebak.

## Uji

- `backend/tests/test_exam_pack.py`
- `PACK=paket.zip node e2e/exam-pack.mjs` di 1440, 390, dan 360 px.

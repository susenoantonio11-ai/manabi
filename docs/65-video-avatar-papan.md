# 65. Video avatar di papan Pembahasan

Permintaan user 2026-12-22: video avatar dari HeyGen tampil di papan hijau Smart Classroom, dan ucapan avatar harus sama
dengan penjelasan di papan. Berlaku di semua halaman kelas karena dipasang sekali di `ExplainerPanel`.

## Alur admin (Add Material, bagian Video Pembahasan Sensei)
1. Pilih materi dan bahasa, tekan "Tulis naskah per bagian". Isinya diambil dari naskah pembahasan yang ada, atau kerangka
   dari materi. Opening dan penutup memakai teks tetap (docs/62).
2. "Simpan dan salin untuk HeyGen", tempel di HeyGen tanpa mengubah kalimat. Latar putih polos, format 16:9.
3. Unggah MP4, WebM, atau MOV sampai 250 MB dan 10 menit. Naskah tadi otomatis menjadi milik video itu.
4. Server menghapus latar, mendengarkan ucapan, dan memasang tiap kalimat naskah pada detik saat terdengar.
5. Periksa per bagian, lalu setujui. Siswa baru melihatnya setelah itu.

Video tanpa naskah tetap bisa diunggah: teks papan diambil dari hasil dengar mesin dan bagiannya dari kata penanda.

## Bagaimana ucapan dan papan dijaga sama
- Satu teks: `captions` dipakai untuk teks di bawah papan dan untuk tulisan di papan. Tidak ada naskah papan terpisah.
- `heard` = hasil dengar mesin, disimpan terpisah. `video_board.compare` membandingkannya dengan teks papan dari dua arah
  memakai bacaan hiragana, jadi beda kanji tidak dihitung salah.
- Di bawah 75% (`MIN_MATCH`) ada tiga pilihan: pakai ucapan video, perbaiki teks, atau centang "Sudah saya dengarkan".
  Tanpa itu persetujuan ditolak server. Kalimat naskah yang tidak terdengar juga dilaporkan.
- Papan soal memakai soal, pilihan, dan kunci Question Bank. Kunci yang berubah menarik video dari siswa.

## Teknis
- Video hasil: MP4 H.264, separuh atas gambar, separuh bawah topeng. Digabung WebGL (`video-figure.tsx`), berjalan juga di Safari.
  Latar yang tidak polos tidak dipotong, videonya tampil dalam bingkai.
- Pekerjaan berjalan di AI Worker (`worker/remote/tasks.py`), laporan lewat `/internal/explainer-videos`.
- Status: draft, processing, review, approved, rejected, failed, archived. Satu video tayang per materi dan bahasa.
- Development: `python -m scripts.process_explainer_video <id>`. Uji: `tests/test_explainer_videos.py`, `e2e/explainer-video.mjs`.
- API HeyGen belum dipakai. Bila nanti dipakai, kuncinya disimpan lewat halaman Settings seperti kunci AI.

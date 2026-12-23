# 73. Video HeyGen dua bahasa, latar transparan, dan foto Sensei baru (user 2026-12-23)

## Foto Sensei
- Foto resmi di papan Pembahasan = foto user 2026-12-23 (jas biru tua, headset satu telinga). Berlaku sebelum video diputar dan di papan bersuara, posisi dan ukuran sama dengan foto lama.
- Sumber `docs/design/sensei-presenter/sumber-sensei-2.png`, aset dibuat ulang lewat `build_assets.py`. Nama berkas berganti setiap ganti foto (`-v2`) supaya foto lama di cache tidak terpakai.
- Mulut foto baru tertutup. Bingkai terbuka = bibir bawah dan dagu foto yang sama diturunkan, isi mulut dari foto lama orang yang sama. Badan, kepala, dan tangan tetap diam.

## Latar putih
- `worker/sensei_video.py`: latar = warnanya sama dengan latar di titik itu (permukaan warna bergradasi, bukan satu warna) DAN letaknya di luar badan menurut PP-HumanSeg (`worker/models_onnx`, OpenCV Zoo, Apache-2.0, 6 MB).
- Ikut hilang: sela mikrofon dan pipi, sela lengan, sudut di bawah siku, bayangan lembut. Tetap utuh: kemeja, kerah, dan manset putih, karena letaknya di tengah badan.
- Tanpa model (atau hasilnya tidak masuk akal) dipakai cara warna saja.

## Dua bahasa dalam satu video
- Penyebab lama: (1) pengenal suara dikunci ke satu bahasa, jadi bahasa yang lain dibuang atau diterjemahkan. (2) Kerangka naskah bawaan yang hanya berisi salam dan judul dianggap naskah video, lalu ucapan lain tidak ditulis.
- Sekarang `listen` memisahkan ucapan di setiap jeda, menilai bahasanya (Jepang atau bahasa pengantar), memotong di tempat bahasanya berganti, dan menulis dalam bahasa aslinya. Kata yang diragukan di tengah kalimat Indonesia didengar lagi sebagai bahasa Jepang.
- Naskah hanya dipakai bila cukup banyak ucapan berasal darinya (`MIN_READ`), dan kalimat di luar naskah tetap ditulis. Papan selalu sama dengan ucapan.
- Suara pengganti mengikuti tulisannya (`voice_lang`), jadi kalimat Indonesia tidak dibacakan mesin Jepang.

## Salam penutup
- Penutup yang terdengar terulang ("最後、最後まで") otomatis dibuatkan versi perbaikan: kalimat penutup resmi yang sama dengan suara MANABI. Bila tidak terdeteksi, tombol "Perbaiki salam penutup". Video asli tidak berubah dan versi baru tetap harus disetujui admin.

## Video yang sudah diunggah
- Setiap cara menghapus latar berubah, naikkan `LOOK` di `sensei_video.py` dan `explainer_video.py`. Saat admin membuka Add Material, video lama diproses ulang satu per satu dari berkas aslinya, tanpa unggah ulang.
- Papan yang belum cocok dengan ucapan (di bawah 75%) dan masih ditinjau: diproses ulang seluruhnya. Selain itu hanya gambarnya yang diganti, teks dan status tayang tidak berubah.
- Dari server: `python -m scripts.explainer_video list|redo|closing`.

Tes: `backend/tests/test_explainer_videos.py`, `e2e/explainer-bilingual.mjs` (video dan pengenal suara sungguhan).

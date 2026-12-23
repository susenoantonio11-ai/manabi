# 77. Proses video HeyGen dan materi lebih cepat

Laporan user 2026-12-23: video dan materi lebih dari 30 menit masih 0%.

## Penyebab (dibaca dari server)
- Satu worker mengerjakan video, dokumen, dan transkripsi bergantian. Video baru menunggu tiga perapian ulang video lama, dan gambar materinya menunggu video itu.
- Video 78 sampai 96 detik diproses 328 sampai 1.032 detik: tebakan bahasa tiap potongan selalu dihitung seperti audio 30 detik, dan latar dihapus bingkai demi bingkai di satu inti.
- Halaman menulis "0%" padahal video belum mendapat giliran.
- Deploy menghapus worker seketika. Video yang sedang dikerjakan hilang dari antrean dan baru dikirim ulang setelah 20 menit.

## Perubahan
| Bagian | Sekarang |
| --- | --- |
| Materi dan dokumen | worker ringan sendiri (`manabi-worker-quick-*`, antrean `quick`), kembali ke antrean utama bila tidak hidup |
| Urutan | unggahan baru prioritas 0, perapian ulang video lama prioritas 9 |
| Latar | hitungan OpenCV, beberapa bingkai bersamaan (`_ordered`), hasil gambar sama |
| Ucapan | tebakan bahasa memakai jendela pendek (`asr.ShortWhisper`), penulisan ucapan tetap jendela penuh, tetapi ucapan pendek yang sebahasa didengar bersama dalam satu jendela (`_together`), yang tidak kembali utuh didengar lagi sendiri |
| Dua tahap | latar dan ucapan dikerjakan bersamaan |
| Terputus | worker dihentikan dengan `docker stop`, video dikembalikan ke antrean, video yang mati mendadak dilanjutkan saat worker menyala, batas diam 5 menit |
| Halaman | "Menunggu giliran, N video di depan". Pesan koneksi baru muncul setelah tiga kali gagal dan hilang sendiri |

Ukuran di mesin uji 4 inti, video 42,6 detik: penghapusan latar 214 detik menjadi 42 detik, beda topeng rata-rata 0,1 dari 255. Kedua tahap di 3 inti: sekitar 324 detik (berurutan) menjadi 99 detik (bersamaan).

Ukuran di server setelah pemasangan pertama: video 77,5 detik selesai dalam 450 detik, sebagian besar untuk 36 kali mendengar jendela 30 detik. Setelah ucapan didengar bersama, tahap ucapan di mesin uji turun dari 50 detik menjadi sekitar 24 detik untuk rekaman 42 detik, tulisannya tetap benar.

Batas CPU worker 3 inti dengan `--cpu-shares 256`, jadi situs tetap didahulukan. Atur di `/etc/manabi-deploy.conf` (`WORKER_CPUS`, `QUICK_WORKER=off`).

Uji: `backend/tests/test_worker_queue.py`.

## Papan dari foto papan tulis (2026-12-23)
Gambar 黒板@1x.png hanya cocok 3 dari 14 baris: furigana terbaca sebagai baris sendiri, kotak yang bersebelahan tersambung, dan jawaban AI pencocok terpotong (`ai_too_long`).
- `board_sync.tidy`: baris furigana dibuang, "触る→触らない" dipisah dari judul kelompoknya, tanda + yang terbaca 十 atau 1 dibetulkan.
- Perubahan bentuk (触る→触らない) dicocokkan walau diucapkan dengan kata penghubung ("jadi").
- `board_notes`: penalaran singkat, jatah jawaban lebih besar, dan sekali percobaan ulang.
- Cara mencocokkan berubah = naikkan `board_sync.VERSION`. Papan yang belum tayang dan belum diedit admin disusun ulang saat Add Material dibuka, beserta versi perbaikannya. Yang sudah tayang atau diedit tidak disentuh.

# 222. Sisa hijau di tepi tangan Sensei

Diminta user 2026-12-31 18:19 WIB: di video Sensei seluruh badan yang direkam dengan latar hijau, warna hijaunya kadang masih
terlihat, terutama di tangan yang bergerak.

## Sebab

Tangan yang bergerak cepat terekam buram oleh HeyGen. Di bagian buram itu warna tangan tercampur warna latar jauh lebih lebar
daripada pita tepi 5 piksel yang selama ini dihaluskan `matte()`. Celah kecil yang tertutup tangan dan badan juga tidak
menyambung ke latar, jadi tertinggal sebagai bidang hijau.

## Perbaikan

`_spill()` di `backend/app/worker/sensei_video.py`, dipanggil di akhir `matte()`:

- Hanya untuk latar hijau (`SPILL_KEY`). Latar putih, abu, hitam, dan biru tidak disentuh, jadi video lama hasilnya sama.
- Banyaknya latar di satu titik dibaca dari kelebihan hijaunya dibanding warna lain. Kulit, jas, kemeja, dan rambut tidak
  punya kelebihan hijau.
- Sampai `SPILL_REACH` dari tepi figur, titik itu dibuat setengah tembus sesuai banyaknya latar dan warnanya dikembalikan.
- Titik yang hampir seluruhnya warna latar (`SPILL_SURE`) dibuang di mana pun letaknya.
- Pantulan hijau di jas dan tangan dinetralkan warnanya, bentuknya tetap.

`LOOK` naik ke 5 (aturan 57), jadi video lama dirapikan ulang sendiri dari berkas aslinya di antrean rendah.

## Batas

Buram di tangan berasal dari rekaman HeyGen dan tidak bisa dihilangkan di MANABI. Yang dihilangkan hanya warna hijaunya.
Pakaian atau benda berwarna hijau di depan latar hijau akan ikut tembus: avatar jangan memakai warna latar.

## Uji

`tests/test_explainer_videos.py::test_no_green_left_on_a_blurred_hand`.

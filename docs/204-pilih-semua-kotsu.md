# 204. Pilih semua di tinjauan コツ

Diminta user 2026-12-29 12:47 WIB: "untuk review コツ buatkan tombol yang bisa pilih semua sekaligus jadi tidak satu satu".

Tombol lama "Setujui ... yang lolos pemeriksaan" tidak tampil bila semua draf yang tersisa bertanda "Perlu dilihat", jadi harus disetujui satu per satu.

## Cara kerjanya
Tambah Materi > Semua materi > コツ pola, di atas daftar draf:
- Centang **Pilih semua** memilih semua draf di saringan yang sedang terbuka (Semua draf atau Perlu dilihat). Setiap draf juga punya centang sendiri, jadi yang tidak jadi tinggal dilepas.
- **Setujui ... yang dipilih** bertanya dulu, lalu semuanya tampil ke siswa sekaligus. Draf yang bertanda "Perlu dilihat" ikut terpilih, dan jumlahnya ditulis di bawah centang dan di pertanyaannya.
- Draf yang masih kosong atau yang materi polanya berubah tidak bisa dipilih, sama seperti penjaga di server.
- Tidak ada yang terpilih atau disetujui sendiri. Tombol lama dan persetujuan satu per satu tetap ada.

Server menerima sampai 600 draf sekali kirim (`ApproveIn`), sama dengan isi satu halaman daftar.

## Pengujian
`backend/tests/test_pattern_tips.py` dan `node e2e/pattern-tips.mjs` sampai 360 px.

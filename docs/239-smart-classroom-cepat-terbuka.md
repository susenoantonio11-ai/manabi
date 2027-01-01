# 239. Smart Classroom langsung terbuka

User 2027-01-01 15:17 dan 15:19 WIB: pintu Smart Classroom lama dimuat, dan Pembahasan tidak langsung terbuka.

## Penyebab (diukur di situs live)

| Bagian | Yang terjadi |
| --- | --- |
| Pintu `/smart-classroom` | Halamannya baru digambar setelah status akun diketahui, dan gambar ruangnya baru diminta sesudah itu (detik ke-6) |
| Tekan "Masuk Smart Classroom" | Kode ruang kelas baru diunduh saat tombol ditekan |
| Kelas Grammar | Daftar semua pola diminta dua kali berurutan |
| Semua kelas | Halaman diminta lagi ke server hanya untuk memilih pelajaran pertama |
| Pembahasan | Menunggu detail pola, lalu penanda versi, baru videonya diminta |

Ukuran video dan kecepatan server bukan penyebabnya.

## Perubahan

- `isPlainPage`: isi pintu sama untuk semua orang, jadi sudah ada di HTML-nya. Lebar layarnya ada di CSS, tidak menunggu skrip.
- Pintu menyiapkan ruang kelas yang dipilih (`router.prefetch`).
- `useRoomStart` mengganti alamat lewat `history.replaceState`, tanpa permintaan ke server.
- Kelas Grammar memakai satu daftar pola, dan Pembahasan dimuat begitu polanya terpilih.
- `useExplainers` meminta versi dan isinya bersamaan.
- `api()`: permintaan baca yang sama dan masih berjalan dipakai bersama. Setiap perubahan data membatalkannya.
- Gambar `/classroom` dan `/exam/room` disimpan browser satu jam, lalu diperbarui di belakang layar. Ganti gambar dengan nama berkas baru.
- `uvicorn --timeout-keep-alive 75`: sambungan frontend ke backend yang menganggur lebih dari 5 detik dulu bisa terputus tepat saat dipakai, dan halamannya menampilkan "Could not load session".

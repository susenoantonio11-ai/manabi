# 196. Deploy tanpa jeda

Laporan user 2026-12-29 05:38 WIB: muncul tulisan "Tidak dapat terhubung ke server". Disuruh dikerjakan 05:43 WIB.

## Penyebab

Setiap pembaruan situs, skrip deploy menghapus container yang lama dulu, baru menyalakan yang baru. Backend baru dianggap siap setelah pemeriksaan kesehatannya yang pertama (30 detik), jadi selama itu semua permintaan ke server gagal. Bila versi barunya rusak, situs mati sampai versi lama dinyalakan lagi.

## Sekarang

`swap_live` di `deploy/manabi-deploy.sh`, untuk backend dan frontend:

1. Versi baru dinyalakan di samping yang lama dengan nama sementara (`manabi-backend-prod-next`).
2. Ditunggu sampai sehat. Selama itu yang lama tetap melayani.
3. Nama resminya dipindahkan ke versi baru. Caddy dan frontend mencari container lewat nama, jadi permintaan berikutnya langsung ke versi baru.
4. Yang lama (`-old`) diberi waktu 30 detik untuk menyelesaikan permintaan yang sedang berjalan, lalu dihapus.

- Versi baru yang tidak sehat dibuang, dan yang lama tidak pernah disentuh.
- Pergantian yang terputus di tengah (misalnya VPS dimulai ulang) dirapikan `recover` di awal siklus berikutnya.
- Worker tetap dihentikan dulu, supaya satu pekerjaan tidak dikerjakan dua kali.
- Selama beberapa puluh detik ada dua backend. Tugas latarnya aman karena sudah memakai kunci di database (`background_fill`, `video_maker`).
- Migrasi database dijalankan sebelum pergantian, jadi versi lama sempat berjalan dengan skema baru. Migrasi wajib tetap kompatibel ke belakang (tambah kolom dulu, hapus belakangan).

## Uji

`sh deploy/test-swap.sh` (butuh Docker, sekitar 2 menit): skrip deploy yang sebenarnya mengganti versi di belakang Caddy, sementara situs uji diakses 100 kali per detik ditambah permintaan panjang 3 detik.

| | Permintaan gagal |
| --- | --- |
| Cara lama | 7.328 dari 15.501 |
| Cara baru | 0 dari 8.175 (paling buruk 1 dari 5.536) |
| Cara baru, frontend MANABI (Next) dan uvicorn yang asli | 0 dari 5.622 |

Saat nama resminya dipindahkan, nama itu kosong beberapa milidetik. Dalam 15 kali uji, 14 kali tidak ada permintaan yang kena dan sekali 1 permintaan gagal (dari 5.536). Karena itu ujinya mengizinkan paling banyak 3 yang gagal.

Angka cara lama sebagian besar dari bagian versi rusak, saat situs mati 2 menit. Uji ini berjalan di CI (`deploy-config`).

## Yang belum

Sinyal siswa yang putus tetap memunculkan pesan yang sama. Coba ulang otomatis belum dikerjakan.

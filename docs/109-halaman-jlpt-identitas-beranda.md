# Halaman JLPT mengikuti identitas beranda (docs/109)

Desain disetujui user 2026-12-25 07:34 WIB, menggantikan tampilan `/course/jlpt` di docs/105 (hero pemandangan, kartu bergambar, enam fitur). Halaman level `/course/jlpt/n5` sampai `n1` tetap.

| Bagian | Isi | Sumber data |
|---|---|---|
| Judul | Tanpa pemandangan (diminta user). Mulai Belajar membuka level terpilih, Cari levelku menuju daftar kemampuan | |
| Lima level | 始 Memulai, 歩 Melangkah, 登 Mendaki, 望 Memandang jauh, 頂 Sampai di puncak | `/jlpt/overview` |
| Kemampuan dan enam bekal | Yang bisa dipahami di level itu, lalu pintu ke enam modul | teks diringkas dari pedoman jlpt.jp, angka dari `/jlpt/overview?level=` |
| Smart Exam Room | Video animasi, kalimat Penting tepat di bawahnya (ponsel 12px), empat fitur | tempat Kelola Video `jlpt-demo` |
| Hasil | Nilai dan lima bagian dari simulasi JLPT terakhir, dengan tiga langkah belajar per bagian | `/practice/sessions`, kosong = ditulis jujur |
| Tujuan | Tujuan dan level menjadi kalimat janji, tanggalnya diteruskan ke Study Planner (`/planner?tab=buat&level=&exam=`) | tujuan disimpan di perangkat (`manabi.jlpt.goal`) |
| Bagian bawah | Sama dengan beranda (`home-footer.tsx`) | |

Teks tiga bahasa di `jlpt-text.ts`. Angka contoh di desain (110/180, 34%) tidak dipakai. Halaman selalu putih, juga di perangkat bertema gelap.

## Video Smart Exam Room
`/home/smart-exam-room.mp4` (57,6 detik, 1920 x 1080, dengan suara) dipakai di halaman ini dan di beranda jam kelima, menggantikan `exam.mp4` dan `demo.mp4`. Isinya: siswa yang ragu tujuh hari sebelum ujian, sapaan Sensei, layar asli Smart Exam Room, hari ujian, lambang dan tagline MANABI, lalu pintu yang terbuka ke dunia yang lebih luas.

- Bagian MANABI dan tagline: tulisannya muncul sendiri seperti tinta. Tangan yang menulis dihapus atas permintaan user (2026-12-25 07:39 WIB), jangan dikembalikan. Musiknya piano, harpa, dan senar yang lembut.
- Narasi dan teksnya bahasa Indonesia. Daftar bagian di beranda (`EXAM_CHAPTERS`) hanya untuk video bawaan.
- Sumber video ada di folder proyek (`jlpt-desain-baru/film-gabungan/`), lisensinya di `frontend/public/home/NOTICE.md`.

Tes: `e2e/jlpt-hub.mjs`, `e2e/home.mjs`.

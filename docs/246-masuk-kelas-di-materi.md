# 246. Masuk kelas di tab Materi, videonya disiapkan di belakang layar

User 2027-01-02 09:14 WIB: memilih Grammar di Smart Classroom langsung ke video dan masih lama dimuat. Usulnya: kalau masih lama, buka halaman materi dulu.

## Hasil ukur di situs live sesudah docs/239 (tamu, Grammar N3)

Tekan "Masuk" sampai gambar video siap: 4,4 dan 5,5 detik. Perbaikan docs/239 mempercepat pintu dan ruangnya, tetapi videonya tetap menunggu berurutan:

| Langkah | Lama |
| --- | --- |
| Ruang kelas dan daftar pelajaran | 1,2 sampai 2,3 detik |
| Isi pembahasan (menunggu papan dan tips juga) | sekitar 1 detik |
| Meminta tautan video | 0,7 sampai 1 detik |
| Server berkas menjawab, lalu gambar pertama siap | 1,3 sampai 1,5 detik |

## Perubahan

- Semua kelas dibuka di tab Materi (`useRoomStart`). Pelajaran yang dipilih tidak berubah: didahulukan yang punya video Sensei. Tautan langsung ke Pembahasan tetap berlaku.
- Begitu daftar video datang, videonya mulai diambil di belakang layar (`warmVideo` di `lib/explainer-videos.ts`), tidak menunggu papan dan tips. Ponsel dan mode hemat data hanya mengambil bagian awalnya. Siswa yang memilih papan bersuara tidak mengunduh video.
- Tautan putar ikut di daftar video siswa (`url` di `VideoOut`), jadi satu permintaan hilang. Hak aksesnya sama: daftar itu sudah diperiksa server, tamu hanya materi contoh. Tautan yang gagal diputar diminta ulang lewat `/url`.

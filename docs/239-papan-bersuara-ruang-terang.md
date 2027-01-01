# Papan bersuara di ruang terang yang sama dengan video (2027-01-01)

Diminta user 2027-01-01 15:39 WIB: desain papan bersuara (narrative board) disamakan dengan Pembahasan, hanya saja Senseinya tidak ada.

- Papan bersuara memakai ruang terang, dinding layar, Alur, LIVE, dan baris tombol yang sama dengan video Sensei seluruh badan (docs/221), di Smart Classroom dan di tinjauan Tambah Materi. Tanpa foto atau figur Sensei.
- Studio dinding batu (docs/220) dan baris tombol lama di bawah papan tidak dipakai lagi untuk papan bersuara.
- Pemutarnya satu: `ExplainerPlayer` menandai layarnya `is-video is-voice` dan `data-full`, jadi gaya ruangnya tidak ditulis dua kali.
- Tulisan yang tidak muat di papan dikecilkan dulu sampai muat (`useShrink` di `explainer-board.tsx`), baru digulung. Ukuran pilihan siswa (docs/149) tetap berlaku.
- Teks ucapan di komputer berada di bawah baris tombol, di atas meja, supaya tidak menutupi papan. Berlaku juga untuk video.
- Ponsel: papan selebar layar, Alur di bawah layarnya.
- Video lama setengah badan tetap di papan tulis lama (keputusan user 2026-12-31 15:50 WIB).

Tes: `ONLY=desk,script,phone node e2e/explainer-screen.mjs` (1440, 390, dan 360 px).

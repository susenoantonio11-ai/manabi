# Cek materi berikutnya tanpa kembali (2026-12-29)

Diminta user 2026-12-29 07:59 WIB: setelah satu materi dicek dan disimpan, materi lain yang perlu dicek harus langsung tampil. Sebelumnya admin harus kembali ke Tambah Materi dan memulai dari awal.

- Berlaku untuk kuis (`quiz-room.tsx`) dan materi impor (`import-desk.tsx`). Kodenya satu: `material-desk/next-up.tsx`.
- Setelah terbit: panel kuning di atas kartu, tombol merah **Cek berikutnya**, lalu daftar sisanya yang digulung. Di ponsel tombolnya ada di bar bawah.
- Sebelum terbit: satu baris "Materi lain yang perlu dicek (n)" di bawah kartu, bisa dibuka untuk berpindah.
- Isinya materi dan kuis bertahap "Perlu ditinjau" dan "Siap terbit". Urutannya: ujian, level, dan kelas yang sama mulai dari judul sesudahnya (minggu 2, 3, 10), yang terlewat, lalu jenis lain.
- Daftar "Kuis yang sudah dibuat" memuat semua kuis (dulu hanya enam), yang perlu dicek di atas.
- Tidak ada yang ditandai atau diterbitkan otomatis.

Tes: `e2e/next-check.mjs` (1440, 390, 360 px) dan `e2e/add-material.mjs`.

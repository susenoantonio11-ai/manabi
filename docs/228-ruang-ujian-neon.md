# Ruang ujian selaras dengan pintu masuknya

Disetujui user 2026-12-31 23:42 WIB ("kerjakan"), permanen. Berlaku untuk simulasi JLPT, simulasi JFT, ujian kelas, dan kuis.

- Ruangnya sama dengan `/exam`: plafon putih, bingkai layar biru, lantai menyala. Hanya bingkai yang navy.
- **Halaman soal dan bacaan putih**, tulisannya hitam (user 23:16 dan 23:18 WIB).
- **Lembar jawaban tetap kertas titik-titik timbul** (user 23:15 WIB), juga di laci ponsel dan jendela kumpulkan.
- **Dokkai memanjang** selebar halaman, soalnya di bawah dan digulung bersama (user 23:18 WIB). Tombol "Bacaan layar penuh"
  (`passage-full`) membuka bacaannya saja, sisa waktunya tetap terlihat, Esc atau "Kembali ke soal" menutupnya. Di ponsel bacaan dan soal
  tetap berpindah lewat dua tombol.
- Semua fitur lama tetap ada (user 23:19 WIB): furigana, huruf, catatan, peserta, laporkan soal, tinjau nanti, layar penuh, anti-cheat.
- Mulai 1200 px lembar jawaban tetap terlihat di samping soal bacaan.
- Di bawah ruang `/exam` tertulis bahwa Mock Examination JLPT dan JFT bukan ujian resmi (user 23:47 WIB, kalimatnya dari beranda lama).

Gayanya hanya di `components/exam/neon-room.css` (kelas `.nx`), dipasang di atas `room.css`. Halaman hasil dan Ruang Belajar belum diubah.

Dijaga `e2e/exam-preview.mjs`, `e2e/exam-results.mjs`, `e2e/jlpt-simulation.mjs`, dan `e2e/exam-room.mjs` sampai 360 px.

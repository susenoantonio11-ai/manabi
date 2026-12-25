# 125. Ruang ujian baru dan layar penuh

Diminta user 2026-12-25 20:32 WIB (kerjakan desain ruang yang formatnya sudah baru) dan 20:35 sampai 20:36 WIB (layar penuh di semua halaman soal).

## Yang memakai tampilan baru
| Layar | Komponen |
| --- | --- |
| Ujian kelas, kuis | `ClassExamRoom` (`components/exam/class-exam-room.tsx`) |
| Hasil ujian kelas | `ClassExamResult` (berkas yang sama) |
| Simulasi JLPT saat mengerjakan | `jlpt-simulation.tsx` |

Bagian bersama ada di `room-parts.tsx` (kepala ruang, alat, buku soal, lembar jawaban, bar bawah ponsel), teksnya di `room-text.ts` (ID, EN, JA), gayanya di `room.css`. Data dan aturan ujian tidak berubah: `session-player.tsx` dan `use-simulation.ts`.

Ruang JFT, hasil simulasi JLPT, hasil kuis, dan jendela konfirmasi masih tampilan lama sampai user menyetujui desainnya.

## Aturan isi
- Lembar jawaban simulasi mengelompokkan nomor per 問題. Nomor 聴解 mulai lagi di setiap 問題. Soal dengan 問題 yang sama diurutkan berdampingan (`arrange`).
- Ujian kelas menampilkan jatah detik per soal, yaitu waktu ujian dibagi jumlah soal. Kunci tidak pernah terlihat sebelum dikumpulkan.
- Kuis: soal yang salah muncul lagi di akhir sampai benar. Ulangan ini hanya di layar, nilai di server tetap dari jawaban pertama.
- Pelajaran di hasil dikelompokkan menurut pola grammar soalnya (`grammar_id`, `grammar_ja` di `SessionItem`, baru dikirim setelah jawaban terbuka), kalau tidak ada menurut kelas dan jenis soal.

## Layar penuh
`full-view.tsx`. Halaman soal menutupi seluruh jendela, lalu browser diminta masuk layar penuh. iPhone tidak punya layar penuh browser, jadi di sana cukup menutupi jendela. `ReadSplit` menaruh bacaan di kiri dan soal di kanan, di ponsel berpindah lewat tombol Bacaan dan Soal. Dipakai juga di tab Latihan lima kelas (`material-exam-drill.tsx`) dan halaman materi (`learning-workspace.tsx`).

## Tes
`e2e/exam-preview.mjs`, `e2e/jlpt-simulation.mjs`, `e2e/exam-room.mjs`, `e2e/reading-master.mjs`, `backend/tests/test_practice.py`.

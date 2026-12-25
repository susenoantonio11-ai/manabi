# 125. Ruang ujian baru dan layar penuh

Diminta user 2026-12-25 20:32 WIB (kerjakan desain ruang yang formatnya sudah baru) dan 20:35 sampai 20:36 WIB (layar penuh di semua halaman soal).

## Yang memakai tampilan baru
| Layar | Komponen |
| --- | --- |
| Ujian kelas, kuis, ruang JFT | `ClassExamRoom` (`components/exam/class-exam-room.tsx`) |
| Simulasi JLPT saat mengerjakan | `jlpt-simulation.tsx` |
| Hasil simulasi JLPT | `JlptResult` (`jlpt-result.tsx`) |
| Hasil ujian kelas dan kuis | `ClassExamResult` (`class-exam-result.tsx`) |
| Jendela pindah bagian dan kumpulkan | `HandInDialog` (`room-parts.tsx`) |

Bagian bersama ada di `room-parts.tsx` (kepala ruang, alat, buku soal, lembar jawaban, bar bawah ponsel), teksnya di `room-text.ts` (ID, EN, JA), gayanya di `room.css`. Data dan aturan ujian tidak berubah: `session-player.tsx` dan `use-simulation.ts`.

Hasil simulasi JFT ada di `JftResult` (`jft-result.tsx`).

Lima layar terakhir (ruang JFT, layar penuhnya, hasil simulasi JLPT, hasil kuis, jendela kumpulkan) disetujui user 2026-12-25 20:58 WIB dengan syarat tampilan ponselnya rapi. Potongan bersama halaman hasil ada di `result-parts.tsx`. Halaman persiapan `/exam/jlpt` masih tampilan lama dan menunggu desainnya disetujui.

## Aturan isi
- Lembar jawaban simulasi mengelompokkan nomor per 問題. Nomor 聴解 mulai lagi di setiap 問題. Soal dengan 問題 yang sama diurutkan berdampingan (`arrange`).
- Ujian kelas menampilkan jatah detik per soal, yaitu waktu ujian dibagi jumlah soal. Kunci tidak pernah terlihat sebelum dikumpulkan.
- Kuis: soal yang salah muncul lagi di akhir sampai benar. Ulangan ini hanya di layar, nilai di server tetap dari jawaban pertama.
- Pelajaran di hasil dikelompokkan menurut pola grammar soalnya (`grammar_id`, `grammar_ja` di `SessionItem`, baru dikirim setelah jawaban terbuka), kalau tidak ada menurut kelas dan jenis soal.

- JFT: satu waktu 60 menit, empat bagian boleh dibuka bebas. Hasilnya berupa persen per bagian, nilai resmi 10 sampai 250 tidak pernah ditebak. Sejak user 22:19 WIB isinya sama dengan hasil JLPT: benar per bagian, lembar jawaban, kartu pelajaran, waktu per bagian, dan Analisis Hasil Ujian. Analisisnya ditulis sekali dari hasil siswa dalam bahasa situs saat itu dan disimpan di `config.analysis`.
- Ruang contoh (JFT dan JLPT) menampilkan Analisis Hasil Ujian yang dihitung dari jawaban di ruang itu tanpa AI (`lib/exam-preview-analysis.ts`) dan ditandai contoh.
- Hasil JLPT: perkiraan nilai, tiga lembar jawaban, pelajaran yang perlu dibuka, waktu per kertas, dan Analisis Hasil Ujian kalau dinyalakan (nama dipilih user 21:32 WIB, dulu "Analisis AI Agent", keterangan "Ditulis AI" di bawahnya dihapus atas permintaan user).
- Hasil kuis: soal salah yang sudah dibetulkan ditandai hijau di perangkat siswa (`manabi.quiz.fixed.<id>`).
- Akun official yang memulai dari `/exam/jlpt` saat soal nyata kurang masuk ke ruang yang sama dengan soal contoh, seperti kartu di `/exam`.

## Jawaban salah: alasan dulu, pelajaran sesudahnya (user 2026-12-25 21:54 WIB)
- Pilihan pertama selalu alasan singkat yang langsung terbaca di halaman hasil (`ShortWhy`, `WhyCard`): jawaban yang benar, pola yang dipakai, dan paling banyak tiga poin. Pilihan kedua "Penjelasan lebih dalam" (penjelasan panjang di soalnya) dan "Buka pelajaran".
- Isinya hanya dari penjelasan yang tersimpan di Question Bank (`why_key`, `why_mine`, `why_points`, `explanation`, arti pola dari Grammar Library), dikirim setelah jawaban terbuka. Belum ada = "Penjelasan soal ini belum ditulis.", tidak pernah dikarang. Catatan AI yang usang karena soalnya berubah tidak dipakai.
- "Buka pelajaran" langsung ke pelajarannya (`lessonPage`, `view=class`), tidak lewat halaman depan Smart Classroom, dan di tab yang sama.
- Pulang: soal yang dibuka tercatat di alamat hasil (`?q=` atau `?why=`), tautan pelajaran membawa `?from=`, dan tombol Kembali kelas memeriksa itu lebih dulu (`lib/exam-return.ts`). Dulu tombol Kembali di dalam ruang selalu menuju halaman depan kelas dan soal yang dibuka tidak tercatat. Halaman pelajaran baru wajib mempertahankan parameter alamat yang ada, dan tautan pelajaran baru dari hasil wajib lewat `withReturn`.

## Ponsel
Alat ruang dan tombol soal masing-masing satu baris, tombol kumpulkan berada di dalam laci Lembar jawaban, hasil JLPT menampilkan satu kertas pada satu waktu, dan jendela muat dalam satu layar. Diperiksa di 390 dan 360 px.

## Layar penuh
`full-view.tsx`. Halaman soal menutupi seluruh jendela, lalu browser diminta masuk layar penuh. iPhone tidak punya layar penuh browser, jadi di sana cukup menutupi jendela. `ReadSplit` menaruh bacaan di kiri dan soal di kanan, di ponsel berpindah lewat tombol Bacaan dan Soal. Dipakai juga di tab Latihan lima kelas (`material-exam-drill.tsx`) dan halaman materi (`learning-workspace.tsx`).

## Tes
`e2e/exam-preview.mjs`, `e2e/exam-results.mjs`, `e2e/exam-return.mjs`, `e2e/jlpt-simulation.mjs`, `e2e/exam-room.mjs`, `e2e/reading-master.mjs`, `backend/tests/test_practice.py`.

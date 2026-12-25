# Halaman JFT dan Smart Exam Room yang sama (docs/110)

Desain disetujui user 2026-12-25 08:45 WIB (halaman JFT) dan 09:10 WIB (bagian kanan Smart Exam Room, pilihan kaca pembesar).

## Halaman `/course/jft`
| Bagian | Isi | Sumber data |
|---|---|---|
| Tiga target | 着 A1, 慣 A2.1, 暮 A2.2 dengan rentang nilai dan kegunaannya | situs resmi Japan Foundation, berlaku sejak Agustus 2026 |
| Satu hari di Jepang | Enam jam, artinya terbuka setelah ditekan, lalu membuka pelajarannya | teks sama dengan `jft-curriculum.ts` |
| Empat bagian ujian, lima bekal | Pintu ke lima kelas dengan progres | `useJftProgress` (perangkat ini) |
| Smart Exam Room | Komponen bersama, lihat di bawah | simulasi JFT terakhir |
| Salah hari ini, paham besok | Persentase benar per bagian dan tiga langkah belajar | `/practice/sessions`, kosong = ditulis jujur |
| Kalimat pertamamu di tempat kerja | Tempat tujuan, target, dan tanggal diteruskan ke Study Planner | tujuan disimpan di perangkat (`manabi.jft.goal`) |

Teks tiga bahasa di `jft-text.ts`. MANABI hanya menampilkan persentase benar, nilai resmi 10 sampai 250 tidak ditebak. Dashboard lima kartu dari kit dihapus.

## Smart Exam Room (`components/landing/exam-room.tsx`)
Dipakai di beranda, `/course/jlpt`, dan `/course/jft`, tampilannya sama. Yang berbeda hanya kalimat pembuka, tempat Kelola Video (`home-exam`, `jlpt-demo`, `jft-demo`), dan tombol masuk.

- Sampul video: lambang MANABI tepat di tengah, "Sekarang giliranmu!" kuas biru nila. Tombol putar hanya ikon.
- Kendali di dalam layar video seperti YouTube: putar, garis waktu, suara, layar penuh. Menghilang 2,5 detik setelah video berjalan.
- Analitik Ujian: persentase benar lima kemampuan, yang tidak diuji ditulis "–".
- Analisis Titik Lemah: satu titik = satu soal, merah = salah. Kesalahan dikelompokkan menurut kemampuan dan tipe soal, kelompok terbesar disorot kaca pembesar.
- Pembahasan Ujian: satu soal yang salah dari kelompok itu, jawabannya dilingkari, dengan pilihan siswa dan penjelasannya. Petunjuk berwarna dengan panah hanya ada di contoh, karena data soal belum menandai bagian petunjuk.
- Rekomendasi Belajar: pelajaran kemampuan terlemah, 10 soal latihannya, lalu simulasi lagi.
- Beranda memakai simulasi JLPT atau JFT terakhir, halaman program memakai simulasi program itu. Tamu dan siswa yang belum punya hasil melihat contoh yang ditandai "Contoh hasil".

Tes: `e2e/exam-room-section.mjs`, `e2e/jft-class.mjs`, `e2e/jlpt-hub.mjs`, `e2e/home.mjs`, `e2e/page-videos.mjs`.

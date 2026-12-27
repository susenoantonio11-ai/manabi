# Beranda kota dan kereta (docs/143)

> Isi beranda, videonya, dan bentuk panel atas di beranda diganti [docs/159](159-beranda-animasi-kelas.md) (user 2026-12-27). Panel atas halaman lain tetap mengikuti dokumen ini.

Diminta user 2026-12-26, desain disetujui 17:57 WIB. Menggantikan isi beranda di docs/107 dan tampilan panel atas di docs/138. Isi panel Jelajahi, pencarian, lonceng, dan menu akun tetap mengikuti docs/138.

## Isi beranda

| Bagian | Isi |
|---|---|
| Kota | Judul "Kelas bahasa Jepang yang datang ke kamu.", kereta yang berjalan (dipilih user), dan layar besar. Tombol di layar memutar video pembuka bersuara. Setelah login tampil sapaan Jepang |
| Kelas (`#program`) | Enam kelas dengan gambar sendiri, urutannya sama dengan Jelajahi (`PROGRAM_LINKS`) |
| Papan tulis (`#jam1`) | Pengunjung menulis あ, 木, 休 dengan jari atau tetikus. Setiap goresan dinilai dari arah dan tempatnya (data KanjiVG) |
| Menit belajar | 10, 25, 45 menit, susunannya dari `class-plan.ts` |
| Smart Exam Room (`#jam5`) | Satu contoh soal dengan alasan setiap pilihan, dan kartu ujian dari `exam-format.ts` |
| Tanya Sensei (`#sensei`) | Tiga contoh percakapan, selalu ditandai contoh |
| Mengapa MANABI hadir (`#filosofi`) | Tetap ada karena menu Tsunagu dan About MANABI menuju ke sini |
| Fuji | "Sekarang giliranmu!" dengan huruf kuas Kaushan Script, putih dan kuning |

## Aturan

- Tanda `#program`, `#jam1`, `#jam5`, `#sensei`, dan `#filosofi` dipakai tautan halaman lain.
- Teks di `home-text.ts` (ID, EN, JA), isi tetap di `home-data.ts`, gambar kartu di `home-art.tsx`, bagian di `home-sections.tsx`, gaya di `home.css` (`ht-*`).
- Teks hitam di atas warna terang. Putih hanya di atas papan tulis, biru ujian, langit Fuji, dan tombol.
- Tanpa harga, potongan, jumlah siswa, atau testimoni. Soal dan percakapan contoh ditandai contoh, simulasi ditulis latihan.
- Tiga video diganti akun official lewat Kelola Video: `home-film` (video pembuka, bersuara), `home-classroom`, dan `home-exam` (rekaman layar, tanpa suara dan berulang).
- "Kurangi gerakan" di perangkat: kereta, goresan, pita, dan rekaman diam.
- Bagian Smart Exam Room lama (`ExamRoom`) hanya di halaman JLPT dan JFT.

## Panel atas

- Di beranda: papan putih bersudut bulat di atas warna kuning, garis biru nila di bawah, penanda merah di bawah menu yang dibuka. Di halaman lain bentuknya sama tetapi selebar layar.
- Panel Jelajahi: tiga kolom, kotak huruf berwarna sama dengan kartu kelas di beranda, Tsunagu di kartu biru nila.
- Pita pengumuman (`landing-promo.tsx`) bergerak dan berisi tiga pesan. Pesan pertama untuk siswa mengikuti akunnya. Berhenti saat disorot, bisa dijeda, dan pilihan jeda diingat di perangkat. Tidak tampil di login, daftar, dan halaman fokus. Promo hanya ditambahkan setelah user menetapkan isinya.

Dijaga `e2e/home.mjs` dan `e2e/top-menu.mjs` sampai 360 px (beranda sampai 320 px).

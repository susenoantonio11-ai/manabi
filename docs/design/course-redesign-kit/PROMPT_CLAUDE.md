# PROMPT IMPLEMENTASI CLAUDE — MANABI COURSE DASHBOARD

Lakukan redesign **hanya pada dashboard halaman utama Course** MANABI berdasarkan `assets/course-approved-mockup.png` dan file HTML/CSS/JS dalam paket ini.

## Instruksi mutlak: batasi ruang lingkup
1. Halaman/menu Course yang saat ini dialihkan atau berganti menjadi **Learning Center** harus dihapus dari alur tampilan Course dan diganti dengan desain Course baru ini. Pastikan menu Course membuka dashboard Course baru, bukan halaman Learning Center lama.
2. Jangan menghapus atau merombak keseluruhan Learning Center jika masih dipakai oleh menu/fitur lain. Yang diganti hanya target halaman utama Course sesuai instruksi ini.
3. Jangan mengubah sidebar kiri, ukuran/lebar/tinggi sidebar, logo MANABI, header/top navigation, breadcrumb global, layout shell, warna global portal, maupun background pemandangan yang sudah ada.
4. Jangan mengubah route atau halaman lain. Jangan mengubah dashboard utama portal, Student Portal, Vocabulary, Kanji, Grammar, Choukai, Assessment, Mock Exam, Question Bank, Document Import, AI Tutor, atau halaman lainnya.
5. Jangan membuat ulang sidebar/header sebagai bagian dari komponen Course. Implementasikan hanya konten di main content slot yang sudah tersedia.

## Acuan visual
- Gunakan `assets/course-approved-mockup.png` sebagai acuan visual utama.
- Pertahankan komposisi, jarak, ukuran kartu, grid, tipografi serif pada judul program, warna merah MANABI, putih, navy, aksen pink lembut, border dan shadow halus.
- Baris pertama berisi 3 kartu: Introduce to Japanese, JFT, JLPT.
- Baris kedua berisi 2 kartu lebih lebar: Intermediate Japanese dan Advance Japanese.
- Setiap kartu menggunakan gambar program PNG yang sesuai dari folder `assets/`.
- Judul program harus tanpa ikon dekoratif di sebelah kiri/kanannya. Ikon fitur kecil di bagian footer kartu boleh dipertahankan.
- Jangan menambahkan ruang kosong besar atau mengubah rasio kartu.
- Bagian bawah menampilkan lima thumbnail pemandangan program dengan label masing-masing.

## File aset dan mapping
- `assets/introduce-to-japanese.png` → Introduce to Japanese
- `assets/jft.png` → JFT
- `assets/jlpt.png` → JLPT
- `assets/intermediate-japanese.png` → Intermediate Japanese
- `assets/advanced-japanese.png` → Advance Japanese

## Integrasi teknis
- Gunakan `course-dashboard.html`, `course-dashboard.css`, dan `course-dashboard.js` sebagai referensi implementasi.
- Pindahkan CSS ke stylesheet proyek dan pertahankan seluruh selector dalam namespace `.manabi-course` agar tidak memengaruhi halaman lain.
- Gunakan path aset yang benar sesuai struktur proyek saat deployment.
- Hubungkan CTA setiap kartu ke route detail course yang sudah ada. Jangan membuat route palsu; periksa route yang tersedia di aplikasi terlebih dahulu.
- Pertahankan autentikasi, role/permission, API, data, dan fungsi backend yang sudah ada.
- Jika route detail belum ada, pertahankan link placeholder sementara dan laporkan route yang perlu dikonfigurasi.
- Pastikan responsive untuk desktop, tablet, dan mobile.

## Validasi sebelum selesai
- Menu Course membuka dashboard Course baru, bukan tampilan Learning Center lama.
- Sidebar, header, logo, dan background global tidak berubah sedikit pun.
- Lima kartu tampil dengan gambar masing-masing.
- Tidak ada ikon dekoratif di samping judul program.
- Fitur filter/view tidak merusak layout.
- Tidak ada perubahan pada halaman lain.
- Bandingkan screenshot pada viewport yang sama dengan mockup referensi.
- Berikan daftar file yang diubah dan ringkasan perubahan.

**Patuhi batasan scope: hanya redesign dashboard halaman utama Course.**

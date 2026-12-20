# MASTER PROMPT — MANABI STUDENT PORTAL

Anda bertindak sebagai Senior Product Designer, Design Systems Engineer, dan Senior Frontend Engineer untuk MANABI, sebuah lembaga pendidikan bahasa Jepang profesional. Implementasikan desain Student Portal berdasarkan mockup referensi di `01_REFERENCE/MANABI_Student_Portal_Approved_Mockup.png` dan aset di `02_BACKGROUND_ASSETS/`.

## 1. Tujuan dan batas kerja
Bangun/rapikan halaman **Student Portal**. Halaman ini bukan Dashboard. Menu `Dashboard` tetap merupakan menu sidebar tersendiri. Jangan mengubah fitur, alur bisnis, API, autentikasi, database, role permission, atau route yang sudah berjalan kecuali ada instruksi eksplisit. Jangan menghapus atau mengganti menu sidebar. Jangan menambahkan panel “Opsi Tagline”. Jangan mengembalikan Philosophy Card; filosofi MANABI diletakkan khusus pada halaman About MANABI.

## 2. Identitas brand
- Brand: `MANABI`.
- Tagline resmi: *Beyond Japanese, Beyond Boundaries.*
- Tepat di bawah tagline, tulis `日本語のその先へ、もっと広い世界へ。` dengan ukuran lebih kecil.
- Logo resmi tidak boleh didesain ulang atau diubah bentuk/komposisinya.
- Nuansa: institusi pendidikan profesional, akademis, terpercaya, berorientasi internasional, dengan sentuhan budaya Jepang dan Momiji.
- Jangan tampilkan terjemahan Indonesia untuk tagline pada header.

## 3. Struktur sidebar — wajib persis
- Dashboard
- About MANABI
- Program
- Learning
  - Student Portal
  - Manabi Studio
    - Course
    - Vocabulary
    - Kanji
    - Grammar
    - Choukai
- Academic
  - Assessment
    - Exam Class
    - Mock Exam Center
  - My Journey
  - Information
  - Question Bank
  - Library Studio
- Tsunagu
  - Sensei
  - Students
  - マナビ 先生 (gunakan ikon robot chatbot dan badge AI)
- Setting

Jaga urutan, ejaan, hirarki, dan nesting. `Dashboard` dan `Student Portal` adalah dua item berbeda. Jangan mengganti nama menu, meratakan submenu, atau mengubah kategori.

## 4. Header
- Header putih bersih seperti kertas.
- Logo MANABI dan tagline berada di kiri/tengah sesuai mockup.
- Tagline Inggris italic; baris Jepang lebih kecil.
- Pojok kanan: Search, Notification (bell dengan badge bila ada unread), Language Switcher, Masuk/Daftar.
- Jangan menutupi cabang/daun Momiji di sudut kiri atas. Background Momiji harus tampak melewati/berada di belakang area header secara elegan, sementara logo tetap jelas.
- Header dibuat sedikit ramping sesuai desain yang disetujui.

## 5. Background kampus
Gunakan `MANABI_Campus_Momiji_Background.png` sebagai arah visual: kampus Jepang modern dengan menara jam, Gunung Fuji di kejauhan, pepohonan Momiji musim gugur, dan batu bertuliskan `学び日本語学校`. Tulisan batu harus terlihat seperti ukiran/pahatan pada batu, bukan teks overlay. Hilangkan bendera merah. Jangan mengubahnya menjadi sekolah atau universitas bermerek nyata. Jangan gunakan foto berhak cipta yang tidak memiliki izin.

## 6. Area utama
- Kanvas konten utama putih bersih seperti kertas.
- Tidak ada Philosophy Card di halaman ini.
- Tampilkan area keunggulan MANABI/Manabi Sensei dan kartu login Student Portal sesuai mockup.
- Tiga kartu shortcut utama harus: `Manabi Studio`, `Assessment`, `Tsunagu`.
- Pertahankan proporsi dan komposisi besar dari mockup. Jangan menambah panel tagline di kanan.

## 7. Manabi Sensei
Pesan utama: `Manabi Sensei siap membantu Anda mengatasi kesulitan selama belajar.`
Tampilkan manfaat dengan bahasa ringkas:
1. Menjawab pertanyaan belajar.
2. Menjelaskan materi yang sulit dipahami.
3. Membantu latihan dan evaluasi.
4. Memberikan saran belajar yang tepat.
5. Mendampingi proses belajar secara konsisten.

Gunakan maskot robot Manabi Sensei yang mengenakan kimono dengan motif Momiji. Robot boleh memiliki display wajah digital sederhana/abstrak, tetapi bukan wajah manusia realistis. Gunakan satu karakter konsisten; jangan mengubah bentuk kostum, warna, atau identitasnya antar halaman. Jangan meniru karakter populer atau maskot berhak cipta. Crop PNG yang disediakan adalah referensi, bukan aset transparan final.

## 8. Bahasa dan teks
Default bahasa UI mengikuti pengaturan aplikasi (mockup contoh Bahasa Indonesia). Gunakan ejaan yang benar dan konsisten. Teks shortcut:
- Manabi Studio — `Kelas interaktif`.
- Course — `Modul lengkap dan terukur`.
- Vocabulary — `Kumpulan Kosakata lengkap`.
- Assessment — `Evaluasi dan simulasi ujian (JLPT & JFT)`.
- Tsunagu — `Komunitas belajar, berdiskusi, dan berbagi bersama MANABI`.
- Tombol autentikasi: `Login`.

## 9. Gaya visual dan ikon
- Profesional, akademis, rapi, tidak terlihat seperti template AI generik.
- Putih bersih sebagai bidang utama; navy/charcoal untuk teks; merah Momiji sebagai aksen utama; gold lembut sebagai aksen sekunder.
- Ikon satu keluarga visual (outline atau duotone konsisten), ukuran dan stroke seragam.
- Hindari emoji sebagai ikon UI, ikon acak, clipart, efek 3D berlebihan, glassmorphism, gradient neon, dan dekorasi yang tidak fungsional.
- Tidak menggunakan foto atau ilustrasi wajah manusia yang terlihat. Untuk komunitas Tsunagu, gunakan simbol buku terbuka, dialog, atau jaringan titik; jangan gunakan ikon wajah orang.
- Gunakan ikon akademik yang lazim dan profesional: buku, mortarboard, clipboard, chart, chat bubble, bell, search, globe, robot.

## 10. Kualitas implementasi
- Gunakan komponen, token, routing, auth, dan icon system yang sudah ada di repository.
- Responsive desktop/tablet/mobile; sidebar punya perilaku responsif yang benar.
- Semua tombol dan link harus berfungsi dan menuju route yang valid. Jangan membuat kontrol dekoratif yang tampak aktif tetapi tidak bekerja.
- Notification memakai data unread dari sistem bila tersedia; jangan hardcode jumlah.
- Language Switcher harus terhubung ke sistem i18n existing.
- Login/register memakai flow auth existing. Jangan membuat form login palsu.
- Jaga aksesibilitas: label, focus state, kontras, keyboard navigation, semantic HTML.
- Optimalkan gambar (WebP/AVIF bila pipeline mendukung), lazy-load area non-kritis, gunakan alt text.
- Jangan menghapus fitur existing, jangan merusak role-based access control, jangan membuat data dummy sebagai data produksi.

## 11. Cara kerja wajib
1. Audit struktur project dan identifikasi page/component existing.
2. Catat file yang akan diubah dan alasan sebelum edit.
3. Reuse komponen, route, API, auth, dan asset pipeline yang sudah ada.
4. Implementasikan perubahan minimal sesuai mockup.
5. Jalankan lint, typecheck, test, dan build yang tersedia.
6. Periksa screenshot pada viewport desktop, tablet, mobile.
7. Laporkan file yang diubah, test yang dijalankan, hasil, dan hal yang belum terverifikasi.
8. Jangan deploy atau mengubah server/production tanpa persetujuan eksplisit.

## 12. Kriteria selesai
Semua item pada `06_QA/ACCEPTANCE_CHECKLIST.md` harus lolos. Jika mockup image memiliki teks yang kurang akurat, teks pada aplikasi harus mengikuti dokumen ini, bukan menyalin typo dari gambar.

# Prompt Claude — MANABI Sidebar Refresh

Lakukan redesign hanya pada komponen global sidebar MANABI berdasarkan spesifikasi berikut. Jangan mengubah dashboard, konten halaman, backend, autentikasi, atau fitur lain yang tidak terkait.

## Arah visual
- Putih bersih sebagai latar utama.
- Navy gelap untuk teks.
- Merah momiji hanya sebagai aksen tipis dan highlight lembut.
- Hindari blok merah besar atau sidebar yang didominasi warna merah.
- Divider abu-abu sangat muda.
- Tidak ada ikon pada item navigasi.
- Bagian bawah sidebar polos, profesional, tanpa ilustrasi atau dekorasi daun tambahan.

## Logo
- Gunakan file logo MANABI yang telah disetujui user: ikon kotak merah membulat dengan siluet daun momiji putih dan tulisan 学び di tengah.
- Tata letak header: logo di kiri, garis pemisah vertikal tipis, teks “Manabi” di kanan.
- Hapus ornamen daun momiji dekoratif tambahan di header.
- Jangan mengubah artwork logo yang disetujui.

## Struktur menu wajib
MAIN:
- Dashboard
- About MANABI
- Program

LEARNING:
- Student Portal
- Manabi Studio
  - Course
  - Vocabulary
  - Kanji
  - Grammar
  - Choukai
  - Membaca (読解)

ACADEMIC:
- Assessment
  - Exam Class
  - Mock Exam Center
- My Journey
- Information
- Content Studio
- Question Bank
- Library Studio

TSUNAGU:
- Sensei
- Students
- マナビ先生

SETTINGS:
- Setting

## Perilaku
- Pertahankan seluruh route yang sudah ada.
- Pertahankan active-route detection.
- Pertahankan expand/collapse pada Manabi Studio dan Assessment.
- Pertahankan role-based visibility.
- Tambahkan “Membaca (読解)” di bawah Manabi Studio. Sebelum membuat route baru, periksa repository dan gunakan route Membaca yang sudah tersedia. Jika belum ada, siapkan konfigurasi yang jelas dan laporkan bahwa route perlu disambungkan; jangan mengarang tujuan.
- Jangan menghapus item menu lain.

## Implementasi
1. Audit komponen sidebar dan konfigurasi navigasi yang ada.
2. Integrasikan styling dari `src/sidebar.css` sebagai referensi desain.
3. Sesuaikan markup ke framework project (React/Next/Vue, sesuai repository), jangan mengganti stack.
4. Jangan menimpa seluruh app shell.
5. Uji semua tautan, dropdown, active state, scrolling, dan tampilan responsive.
6. Pastikan sidebar menyambung dari bagian paling atas viewport dan tinggi minimal 100vh.
7. Laporkan file yang diubah serta route Membaca yang digunakan.

Penting: CSS dan HTML di paket ini adalah referensi implementasi. Integrasikan ke komponen existing dengan mempertahankan logic dan route aplikasi.

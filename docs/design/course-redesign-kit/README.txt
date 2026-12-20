MANABI COURSE REDESIGN KIT

Isi paket:
- assets/course-approved-mockup.png : mockup visual yang disetujui
- assets/introduce-to-japanese.png : gambar program pemula
- assets/jft.png : gambar program JFT
- assets/jlpt.png : gambar program JLPT
- assets/intermediate-japanese.png : gambar program Intermediate
- assets/advanced-japanese.png : gambar program Advanced
- course-dashboard.html : markup konten halaman Course saja
- course-dashboard.css : seluruh styling komponen Course, termasuk CSS background image per kartu
- course-dashboard.js : interaksi tampilan grid/list dan tab
- PROMPT_CLAUDE.md : instruksi Claude dengan batasan scope implementasi

PENTING:
Paket ini tidak berisi atau mengganti sidebar/header global. Masukkan hanya section Course ke main content slot aplikasi yang sudah ada. Pertahankan route, backend, autentikasi, dan seluruh halaman selain dashboard utama Course.

Mapping CSS image:
.manabi-course-card__art--intro -> assets/introduce-to-japanese.png
.manabi-course-card__art--jft -> assets/jft.png
.manabi-course-card__art--jlpt -> assets/jlpt.png
.manabi-course-card__art--intermediate -> assets/intermediate-japanese.png
.manabi-course-card__art--advanced -> assets/advanced-japanese.png

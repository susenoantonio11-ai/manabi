# 43. Dashboard Course (Learning > Manabi Studio > Course)

> Learning Center (`/practice`) dihapus 2026-12-22, lihat docs/67. Kartu Intermediate/Advance kini membuka `/course/jlpt?level=3` / `?level=1`.

Sumber desain: `docs/design/course-redesign-kit/` (salinan MANABI_Course_Redesign_Kit, mockup
`assets/course-approved-mockup.png`). Scope kit: hanya isi halaman Course. Sidebar, header, logo,
shell, dan halaman lain tidak diubah.

## Yang berubah
- Route baru `/course` (`frontend/src/app/(app)/course/page.tsx`, komponen
  `components/course/course-dashboard.tsx`). Menu sidebar **Course** sekarang membuka `/course`,
  bukan lagi Learning Center (`/practice`).
- Learning Center (`/practice`) tetap ada dan tetap dipakai fitur lain (Mode Review, sesi, materi,
  notifikasi SRS, tautan dari Grammar/Choukai). Saat dibuka, menu yang menyala tetap Course.
- Banner kampus musim dingin (yang sama dengan Student Portal) tampil juga di `/course`, dengan judul
  "Course" dan subjudul di kiri (`PortalBanner` di `app-shell.tsx`, kelas `manabi-campus-banner--course`).
- Lima kartu program (3 di baris pertama, 2 lebih lebar di baris kedua), judul serif tanpa ikon
  dekoratif, ikon fitur kecil di footer, tombol panah merah. Toggle grid/daftar. Galeri
  pemandangan di mockup hanya contoh dan tidak ditampilkan (dihapus 20 Des atas permintaan user). Teks di locale `course.*` (id, en, ja).
- Gambar program: `frontend/public/course/{intro,jft,jlpt,intermediate,advanced}.webp`, dibuat dari PNG
  kit (tepi putih dipangkas, diperbesar 3x Lanczos karena PNG asli hanya 95 px tinggi).
- CSS di `globals.css`, seluruhnya di namespace `.manabi-course*` dan `.manabi-campus-banner--course`.
- `/course` masuk `STUDENT_GATED_PREFIXES` (Manabi Studio butuh login Student Portal, admin lolos).

## Tautan kartu (sementara)
Belum ada route detail per program, jadi tombol panah membuka Learning Center dengan filter level:

| Program | Tujuan |
| --- | --- |
| Introduce to Japanese | `/practice?level=5` (N5) |
| JFT | `/practice?level=4` (N4, setara JFT-Basic A2) |
| JLPT | `/practice` (semua level, default N1) |
| Intermediate Japanese | `/practice?level=3` (N3) |
| Advance Japanese | `/practice?level=1` (N1) |

Bila nanti ada halaman detail per program (mis. `/course/jft`), cukup ganti `href` di `COURSE_PROGRAMS`.
Tab "Program Course" / "Semua Program" saat ini sama isinya (lima program), sesuai kit.


# Urutan Implementasi MANABI Grammar

1. Audit repo, git status, routes, Class Hiragana/Dokkai/Choukai, Question Bank, Media Library, S3, RBAC, Language Switcher, TTS, Manabi Sensei.
2. Catat komponen shared yang dapat dipakai ulang. Jangan coding sebelum audit selesai.
3. Buat/reuse shared Class shell: header, progress, tab, roadmap collapse, right panel collapse.
4. Implementasikan Grammar Hub dan routing Learning/Practice.
5. Implementasikan Grammar Learning dengan struktur roadmap modul/pertemuan, materi terarah, jadwal, contoh dan pola.
6. Hubungkan fitur Hiragana toggle, Language Switcher dan Audio Reader eksisting.
7. Implementasikan Grammar Practice dengan pemilihan JLPT/JFT dan filter Question Bank.
8. Implementasikan teacher/admin content form: manual input dan PDF import/extraction yang sudah ada.
9. Hubungkan image/audio upload ke S3 service eksisting, simpan metadata di PostgreSQL.
10. Hubungkan publish ke Media Library dan Question Bank menggunakan mekanisme eksisting.
11. Hubungkan Manabi Sensei dengan konteks materi/soal yang aman.
12. Uji role, responsive, accessibility, empty/error/loading, retry, idempotency, dan regression.
13. Serahkan daftar file berubah, test results, API/schema changes, dan screenshot setiap halaman.
14. Deployment ke VPS hanya setelah persetujuan eksplisit.

## Jangan
- Jangan membuat bucket, worker, question bank, media library, AI tutor atau translator baru.
- Jangan menghapus atau mengganti pipeline PDF/audio yang sudah berjalan.
- Jangan mengubah infra atau secrets tanpa izin.
- Jangan menampilkan data dummy sebagai statistik real.

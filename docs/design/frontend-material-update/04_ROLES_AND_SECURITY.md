# Roles, Permissions, and Security

## Official
- Dapat mengelola materi sesuai scope organisasi dan authorization yang sudah berlaku.
- Dapat mengimpor, membuat, mengedit, menghapus, mengatur template, preview, dan publish sesuai permission backend.
- Dapat mengelola materi dan distribusi sesuai scope.

## Teacher
- Dapat mengelola materi untuk kelas/course yang ditugaskan.
- Dapat import, create, edit, preview, save draft, dan publish sesuai permission backend.
- Tidak boleh melewati batas kelas/course assignment.

## Student — STRICT VIEW/LEARN ONLY
Siswa boleh:
- Melihat materi yang sudah dipublikasikan dan ditugaskan.
- Membaca teks dan penjelasan.
- Memutar audio/video yang diizinkan.
- Melihat subtitle/transcript bila diaktifkan.
- Mengerjakan latihan/ujian.
- Melihat nilai/feedback sesuai pengaturan guru.

Siswa dilarang:
- Menambah, mengunggah, mengimpor, mengedit, atau menghapus materi.
- Mengakses Add Material atau Create Material.
- Mengunduh file asli PDF, DOCX, PPTX, audio, atau video.
- Mengakses Question Bank atau Media Library sebagai pengelola.
- Mengakses direct source URL, export, atau endpoint pengelolaan.
- Membuat atau mengelola template.

## Enforcement

Frontend:
- Sembunyikan tombol/route pengelolaan bagi Student.
- Jangan mengandalkan frontend sebagai satu-satunya kontrol.

Backend:
- Pertahankan dan gunakan authorization backend yang sudah ada.
- Verifikasi semua endpoint management menolak Student.
- Verifikasi Teacher dibatasi ke assigned classes/courses.
- Jangan mengubah backend tanpa kebutuhan yang dibuktikan oleh audit dan persetujuan terpisah.

Storage/streaming:
- Gunakan private storage dan mekanisme authorized playback yang sudah ada.
- Student tidak mendapat link unduh sumber asli.
- Jangan menjanjikan pencegahan screenshot/screen recording eksternal; fokus pada pembatasan akses langsung dan download file.

Audit:
- Catat perubahan/publikasi melalui mekanisme audit yang sudah ada.

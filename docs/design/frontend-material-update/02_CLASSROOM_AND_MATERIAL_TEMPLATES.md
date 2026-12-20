# Classroom Layout Template vs Learning Material Template

Dua sistem template harus dipisahkan dengan jelas.

## A. Classroom Layout Template

Mengatur presentasi/struktur visual halaman suatu Class. Contoh konsep:
- MANABI Standard Classroom.
- Course & Module Classroom.
- Language Learning Classroom.
- Exam Preparation Classroom.
- Custom Classroom Layout.

Ketentuan:
- Layout dipilih pada pengaturan Class atau Classroom Design.
- Preview layout sebelum diterapkan.
- Apply hanya ke Class yang sedang dipilih, kecuali pengguna secara eksplisit memilih cakupan lain dan memiliki izin.
- Setiap Class dapat memiliki layout sendiri.
- Perubahan layout tidak mengubah isi materi, soal, atau file sumber.
- Material Template tidak boleh diam-diam mengganti Classroom Layout.

## B. Learning Material Template

Mengatur komposisi konten di dalam satu materi:
- Video Lesson.
- Listening Lesson.
- Reading Lesson.
- Grammar Lesson.
- Vocabulary Lesson.
- Kanji Lesson.
- Practice / Quiz.
- Mock Exam.
- Custom Material.

Ketentuan:
- Dipilih di Add Material.
- Mengisi blok/struktur awal editor.
- Dapat diedit setelah dipilih.
- Tidak mengubah layout global/halaman Class.
- Dapat digunakan lintas program dengan metadata level dan course.

## C. Contoh relasi

| Class | Classroom Layout | Material Template |
|---|---|---|
| JLPT N5-A | Language Learning | Kanji Lesson |
| JLPT N3-B | Course & Module | Reading Lesson |
| JFT A2 | Exam Preparation | Listening Lesson |
| Foundation | MANABI Standard | Video Lesson |

## D. Custom Template Builder

Teacher/Official yang berwenang dapat membuat template:
- Nama.
- Kategori.
- Deskripsi.
- Program dan level opsional.
- Subject.
- Content blocks.
- Question structure.
- Scoring settings bila relevan.
- Preview.
- Save personal/organization template sesuai hak akses.

Jangan membangun template builder backend baru bila fitur/template model sudah ada. Audit dan reuse implementasi eksisting terlebih dahulu.

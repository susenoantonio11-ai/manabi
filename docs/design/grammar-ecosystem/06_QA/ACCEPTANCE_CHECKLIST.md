
# Acceptance Checklist — MANABI Grammar

## UI consistency
- [ ] Grammar Hub mengikuti shell MANABI dan momiji theme.
- [ ] Grammar Learning dan Practice memiliki Class shell konsisten.
- [ ] Roadmap hide/unhide memperluas area materi dan mempertahankan active item.
- [ ] Panel kanan dan Manabi Sensei tersedia serta responsif.
- [ ] Tab Class, Slide, Materi, Latihan, Pembahasan bekerja.

## Learning
- [ ] JLPT N5–N1 filter bekerja berdasarkan data.
- [ ] JFT learning path hanya muncul jika didukung data.
- [ ] Urutan modul/pertemuan dan target jadwal konsisten.
- [ ] Hiragana hide/unhide tetap bekerja.
- [ ] Language Switcher menerjemahkan teks terpilih tanpa mengganti teks Jepang.
- [ ] Audio Reader/TTS tetap bekerja.

## Practice
- [ ] JLPT/JFT selector memfilter data sesuai program.
- [ ] JLPT N5–N1 tidak tercampur dengan metadata JFT.
- [ ] Pilihan jawaban berada di bawah pertanyaan.
- [ ] Submit, scoring, pembahasan, attempt history dan progress menggunakan Question Bank eksisting.

## Teacher/admin
- [ ] Siswa tidak dapat melihat/mengakses halaman atau API manajemen materi.
- [ ] Guru/Official/Admin dapat membuat draft sesuai permission.
- [ ] Input manual berfungsi.
- [ ] PDF import dan extraction eksisting tetap berfungsi.
- [ ] Audio upload/record/import eksisting tidak regress.
- [ ] Gambar/audio/PDF tersimpan melalui S3 Awan VPS yang sudah dikonfigurasi.
- [ ] Metadata dan relasi tersimpan di database.
- [ ] Materi terpublikasi muncul satu kali di Media Library.
- [ ] Soal terpublikasi muncul satu kali di Question Bank.
- [ ] Retry tidak menggandakan file, materi, atau soal.

## Quality and safety
- [ ] Loading, empty, error, retry, success state jelas.
- [ ] Keyboard navigation, focus, contrast, screen sizes diuji.
- [ ] Regression Hiragana, Dokkai, Choukai, auth, upload, Question Bank, Media Library lulus.
- [ ] Tidak ada perubahan infra/deployment tanpa approval.

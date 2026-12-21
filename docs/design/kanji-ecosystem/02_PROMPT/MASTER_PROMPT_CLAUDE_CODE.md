# MASTER PROMPT CLAUDE CODE — MANABI KANJI ECOSYSTEM

## 1. Tujuan
Implementasikan ekosistem Kanji (漢字) MANABI dengan konsistensi visual dan fungsional terhadap Class Hiragana, Dokkai, Choukai, dan Grammar yang sudah ada. Seluruh fitur inti kelas harus sama. Kanji memiliki fitur domain khusus berupa video cara penulisan/stroke order yang sudah dibangun dan WAJIB dipertahankan.

## 2. Aturan kerja repository (WAJIB)
1. Audit repository, komponen, route, schema, API, role, storage, Media Library, Question Bank, dan video penulisan Kanji yang sudah ada sebelum mengubah kode.
2. Gunakan kembali komponen dan layanan yang ada. Jangan membuat sistem upload, storage, Question Bank, Media Library, AI tutor, atau worker duplikat.
3. Jangan menghapus, mengganti, atau merusak fitur yang sudah berjalan.
4. Jangan menjalankan perintah destruktif seperti `git reset --hard`, `git clean`, `git checkout --`, atau `git restore`.
5. Jangan mengubah domain, firewall, Docker network/volume, secrets, database, bucket, deployment, atau infrastruktur VPS tanpa persetujuan eksplisit.
6. Pertahankan pekerjaan lokal/uncommitted. Buat backup/branch sesuai workflow repository sebelum perubahan besar.
7. Implementasi bertahap; jalankan test relevan setelah setiap tahap dan laporkan file yang diubah.

## 3. Halaman dan konsistensi desain
Buat empat halaman sesuai mockup terpisah:
- Kanji Hub.
- Kanji Learning Class.
- Kanji Practice Class.
- Tambah Materi Kanji.

Gunakan tema MANABI Momiji: putih/cream, merah MANABI, aksen momiji lembut, radius dan shadow konsisten. Gunakan header, sidebar, breadcrumb, tab kelas, toolbar anotasi, panel kanan, progress, spacing, typography, dan responsive behavior yang sama dengan class lain.

Semua Class wajib mempunyai pola fitur inti yang sama:
- Roadmap kelas di sisi kiri yang dapat hide/unhide untuk memperluas ruang materi.
- Tab Class, Slide, Materi, Latihan/Practice, Pembahasan.
- Progress kelas/pertemuan.
- Panel kanan: Peserta, Chat, Materi, Tugas, Catatan sesuai pola komponen yang sudah ada.
- マナビ先生 (Manabi-sensei) pada panel kanan dengan konteks materi/soal.
- Toolbar anotasi dan navigasi halaman/soal bila sudah tersedia pada class lain.
- Tombol Tambah Materi hanya terlihat bagi role Guru/Official/Admin; siswa tidak melihat tombol.

## 4. Role & keamanan
Role yang diizinkan mengelola materi: `teacher`, `official`, `admin` (sesuaikan dengan enum/role aktual repository; jangan membuat role baru bila sudah ada).
- Frontend: render tombol `+ Tambah Materi` di Kanji Learning Class dan Kanji Practice Class hanya untuk role yang berwenang.
- Backend: semua endpoint create/update/delete/upload/publish/review harus memeriksa role dan ownership/scope sesuai pola RBAC yang sudah ada.
- Siswa yang memanggil API atau URL admin secara langsung harus menerima 403.
- Jangan mengandalkan penyembunyian tombol sebagai satu-satunya kontrol keamanan.
- Jangan membuat mekanisme self-promotion atau menerima role dari payload pengguna.

## 5. Fitur khusus Kanji yang wajib dipertahankan
Audit dan pertahankan implementasi video cara penulisan Kanji yang sudah ada, termasuk:
- video stroke order / urutan goresan;
- pemutaran, pause, seek, replay, dan kontrol yang sudah tersedia;
- hubungan video dengan karakter Kanji yang benar;
- tampilan langkah/urutan goresan jika sudah ada;
- media asli dan metadata terkait.

Jangan mengganti video yang sudah ada dengan animasi dummy, gambar statis, atau video placeholder. Jika ada kekurangan, tingkatkan secara kompatibel tanpa menghilangkan API, data, atau pengalaman lama. Pastikan video tetap dapat diputar di halaman Learning, detail Kanji, dan tempat lain yang saat ini menggunakannya.

Data Kanji mempertahankan field yang sudah digunakan sistem, misalnya karakter, onyomi, kunyomi, arti, jumlah goresan, radical, contoh kosakata, furigana, dan referensi video. Audit nama field aktual sebelum implementasi; jangan membuat schema paralel tanpa alasan dan persetujuan.

## 6. Kanji Hub
- Entry point Kanji Learning dan Kanji Practice.
- Filter level JLPT N5, N4, N3, N2, N1 dan JFT bila didukung.
- Ringkasan target, jadwal, progres, materi terakhir, dan rekomendasi.
- Semua link menuju halaman kelas dengan konteks program/level yang benar.

## 7. Kanji Learning Class
- Roadmap modul/pertemuan/latihan di kiri; toggle hide/unhide.
- Materi Kanji menampilkan karakter besar, bacaan onyomi/kunyomi, arti, radical, jumlah goresan, contoh kosakata dan kalimat.
- Video cara penulisan Kanji tetap menjadi fitur utama. Sediakan kontrol pemutaran sesuai implementasi saat ini.
- Furigana Hide/Unhide: gunakan fitur yang telah dibangun di MANABI; jangan membuat toggle palsu atau mengganti mekanisme existing.
- Language Switcher: teks/kanji/kosakata yang dipilih dapat diterjemahkan menggunakan fitur yang sudah ada. Hormati bahasa tujuan yang dipilih.
- Audio Reader/TTS untuk membaca teks Jepang menggunakan layanan existing.
- Manabi-sensei menerima konteks Kanji/materi aktif dan dapat menjelaskan bacaan, arti, radical, stroke order, contoh, dan perbedaan penggunaan.
- Progress, bookmark/favorite, catatan, dan jadwal mengikuti pola class lain.

## 8. Kanji Practice Class
- Struktur class sama dengan Learning Class: roadmap hide/unhide, tab, progress, panel kanan, Manabi-sensei, toolbar, language switcher, furigana toggle, audio reader, dan navigasi.
- Mendukung level JLPT N5–N1 dan JFT jika tersedia pada aplikasi.
- Mendukung latihan berjenjang (Latihan 1, 2, 3, 4 dan evaluasi) dengan konfigurasi sesuai materi/kurikulum.
- Jenis soal menggunakan Question Bank dan engine yang sudah ada.
- Pilihan jawaban ditempatkan di bawah pertanyaan sesuai pola yang disetujui.
- Pembahasan, kunci jawaban, skor, riwayat, dan analitik menggunakan logic existing.
- Tombol `+ Tambah Materi` hanya untuk Guru/Official/Admin, ditempatkan pada toolbar class. Tombol membuka workflow pengelolaan yang sama dengan tombol di Learning Class.

## 9. Tambah Materi Kanji
Hanya Guru/Official/Admin yang dapat mengakses.
- Informasi materi: program JLPT/JFT, level, tema, urutan, judul, deskripsi, target belajar.
- Data Kanji: karakter, onyomi, kunyomi, arti, jumlah goresan, radical, level, contoh kosakata dan kalimat.
- Video cara penulisan: upload atau pilih video yang sudah ada di Media Library; pertahankan format, player, dan relasi video existing.
- Gambar/ilustrasi opsional.
- Audio pendukung opsional.
- Soal latihan: buat/tautkan soal melalui Question Bank existing.
- Sumber materi: input manual dan impor/scan PDF bila pipeline tersebut tersedia; jangan menghilangkan fitur import yang sudah ada.
- Simpan sebagai draft, tinjau, jadwalkan, dan publikasikan sesuai workflow existing.
- Validasi file, ukuran, MIME type, metadata, dan relasi asset.

## 10. Storage, Media Library, Question Bank
- Setiap file yang diunggah disimpan melalui storage S3 Awan VPS yang sudah dikonfigurasi.
- Database relasional menyimpan metadata, asset key, owner, checksum, mime type, size, hubungan materi, status, dan audit; jangan menyimpan binary besar di PostgreSQL.
- Gunakan signed URL/otorisasi existing. Jangan mengekspos credential S3 di browser.
- Materi Kanji yang dipublikasikan otomatis tersedia pada Resources Studio > Media Library sesuai kontrak integrasi existing.
- Soal masuk/terhubung ke Question Bank existing.
- Jangan mengubah alur Dokkai/Choukai/Grammar/Hiragana yang sudah berjalan.
- Operasi retry harus idempotent; cegah duplikasi asset dan question.

## 11. Jadwal dan progres
- Kanji Learning harus terarah dan terjadwal: target level, jumlah Kanji per sesi, tanggal target, jadwal mingguan, progress dan pengingat.
- Integrasikan Google Calendar hanya melalui integrasi yang sudah ada; jangan membuat konektor baru tanpa audit dan persetujuan.
- Jadwal tidak boleh mengubah progress secara otomatis tanpa penyelesaian aktivitas yang sah.

## 12. Tahapan implementasi
Phase 0: audit repository, screenshot/route existing, data model, role, video stroke order, upload pipeline, S3, Media Library, Question Bank.
Phase 1: shared class layout parity dan Kanji Hub.
Phase 2: Kanji Learning Class termasuk video stroke order.
Phase 3: Kanji Practice Class dan Question Bank.
Phase 4: role-gated Tambah Materi dan workflow penyimpanan.
Phase 5: regression, accessibility, responsive, security, performance.

Sebelum coding, tulis audit singkat: komponen yang akan dipakai ulang, fitur Kanji video yang ditemukan, endpoint/schema existing, dan risiko. Jangan lanjut ke perubahan backend/infrastruktur yang berisiko tanpa persetujuan.

## 13. Definition of Done
- Empat halaman sesuai mockup.
- Learning dan Practice mempunyai parity fitur inti dengan class lain.
- Roadmap hide/unhide bekerja.
- Video penulisan Kanji existing tetap berfungsi.
- Furigana hide/unhide, language switcher, audio reader, dan Manabi-sensei menggunakan fitur existing.
- Tambah Materi muncul hanya untuk Guru/Official/Admin di kedua class.
- Siswa tidak dapat mengakses endpoint/URL pengelolaan.
- File menggunakan S3 Awan VPS existing; metadata di database.
- Media Library dan Question Bank terintegrasi tanpa duplikasi.
- Tidak ada regression pada Hiragana, Dokkai, Choukai, Grammar.
- Tests, migration plan, rollback plan, dan ringkasan perubahan diserahkan.

# 47. Template banner pemandangan dan aturan presisi layout

Keputusan user 2026-12-20 (thread "Bangun halaman utama JLPT"). Berlaku permanen untuk semua halaman.

## Banner pemandangan tetap

- Aset resmi: `frontend/public/portal/campus-momiji.webp`, panorama musim gugur "MANABI Campus Momiji Background" dari user (Gunung Fuji, pohon momiji, gedung sekolah). Panorama musim dingin bersakura (`campus-winter.webp`) tidak dipakai lagi.
- Banner hanya menampilkan SETENGAH KANAN panorama, yaitu gedung sekolah dengan prasasti 学び日本語学校 dan pohon momiji: `frontend/public/portal/campus-momiji-school.webp` (potongan x >= 50% dari aset resmi, tanpa diubah).
- Komponen: `SceneBanner` di `frontend/src/components/layout/scene-banner.tsx`, gaya `.mnb-scene*` di `globals.css`. Dipasang lewat `PortalBanner` di `app-shell.tsx`, tepat di bawah header.
- Isi kiri: eyebrow (garis merah kecil sebagai aksen non-teks), judul serif, judul Jepang opsional, subjudul, catatan opsional. Semua teks hitam. Padding kiri sama dengan konten halaman (1rem / 1.5rem / 2rem) supaya judul sejajar dengan isi di bawahnya.
- Tinggi tetap 15rem (12.5rem di bawah 1100px). Di ponsel gambar memenuhi lebar dengan gradasi putih dan teks di bawahnya.
- Halaman yang memakai (PR 122 dan PR lanjutan, user 2026-12-20 "semua halaman harus diubah"): Student Portal, Course, Introduce to Japanese, JFT Class, JLPT Hub, Kosakata, Kanji, Tata Bahasa, Membaca, Choukai, Learning Center, Kosakata & Kanji (/cards), Exam Center, Mock Exam Center, Study Planner, Analytics, AI Tutor, Content Studio, Question Bank, Media Library (/media dan /resources/content-studio/files), Document Import. Daftarnya ada di `MODULE_BANNERS` (app-shell.tsx).
- Judul, judul Jepang, dan deskripsi halaman hanya ada di banner. Hero lama di dalam halaman dihapus supaya tidak dobel. Tombol dan filter halaman tetap di bawah banner.
- Halaman kerja (detail kanji, sesi ujian, studio Choukai, workspace materi) tidak memakai banner supaya ruang kerja lega.
- Pemandangan latar per halaman (`SceneBackdrop`, tema nara-spring, fuji-temple, samurai, dll.) dipensiunkan: komponennya merender kosong. Jangan dihidupkan lagi.
- Halaman baru wajib memakai komponen ini lewat `MODULE_BANNERS`, bukan gambar sendiri.
- Dilarang: sakura, panorama penuh selebar halaman, gambar berbeda per halaman, menggambar ulang pemandangan.

## Presisi layout

- Satu grid jarak 1rem. Kolom kiri dan kanan mulai di garis atas yang sama.
- Kartu dalam satu baris tingginya sama, padding sama (1.1rem 1.2rem), radius sama.
- Judul panel dan tombol sejajar pada baseline yang sama, tombol aksi rata kanan.
- Tidak ada elemen dekoratif yang dirotasi atau dimiringkan pada panel, tidak ada border kiri tebal yang membuat panel tampak bergeser.
- Sebelum merge, periksa screenshot desktop 1440 px dan ponsel 390 px.

## Header

- Header (search, notifikasi, bahasa, akun) tidak memuat tagline. Tagline "Beyond Japanese, Beyond Boundaries." dan baris Jepangnya hanya ada di lockup sidebar.

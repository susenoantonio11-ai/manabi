# Latihan per materi di Smart Classroom (docs/128)

Disetujui user 2026-12-26 05:10 WIB. Menu ujian dipisah menurut program: 05:35 sampai 05:38 WIB.

## Keputusan user

- Practice di Smart Classroom tidak dihapus, tetapi disempurnakan khusus untuk materi yang sedang dibuka. Contoh dari user: di 〜たばかり, sistem mencari semua soal たばかり, mengumpulkannya menjadi satu latihan, dan siswa memilih banyaknya soal atau mengaturnya sendiri.
- Soal keseluruhan (semua materi) ada di Persiapan Smart Exam Room dan Ruang Belajar (docs/127).
- "Soal JLPT dan JFT" dipisah menjadi dua menu, **Soal JLPT** dan **Soal JFT**. Keduanya selalu terlihat. Siswa hanya mengerjakan soal programnya. Menu yang bukan programnya berisi keterangan "Materi tidak tersedia untuk program ini".

## Cara kerja

| Bagian | Isi |
| --- | --- |
| Kelas | Grammar, Kanji, Vocabulary, Reading, Choukai, Introduce to Japanese |
| Pilihan siswa | jumlah (5, 10, 20, semua, isi sendiri), pembagian bentuk soal, asal soal (semua, belum pernah, pernah salah), pembahasan tiap soal atau di akhir, dan kanji atau kata tertentu |
| Hasil | kertas 練習プリント dengan lingkaran merah, alasan yang salah, ulangi yang salah, nilai terakhir di roadmap |

- Pencarian soal: `backend/app/services/material_practice.py` dan `pattern_match.py`. Pola yang mirip dibedakan, たばかり bukan てばかり, たばかりに, atau たばかりか.
- Program siswa: `backend/app/services/exam_program.py`, dari enrollment aktif. Akun official mendapat keduanya. Server juga menolak soal di luar program siswa.
- Soal JFT = soal dari materi, koleksi, atau folder yang namanya memuat "JFT" (`isJftMaterial` di frontend memakai aturan yang sama). Selain itu soal JLPT.
- Soal di dalam paket Choukai milik paket itu sendiri, namanya "Soal paket ini", dan tidak dipisah.
- Kunci jawaban tidak dikirim sebelum dijawab. Kalimat contoh di "Dari mana soal ini dikumpulkan" hanya dari soal yang sudah pernah dijawab siswa itu.
- Tampilan: `frontend/src/components/class/material-practice/`, satu untuk semua kelas. Soal yang dibuat dari isi pelajaran dicatat di perangkat siswa, soal ujian di server.
- Alamat `/kanji/practice`, `/grammar/practice`, dan `/practice/choukai/practice` sekarang ke Ruang Belajar atau materinya.

Tes: `backend/tests/test_material_practice.py`, `e2e/material-practice.mjs` (enam kelas, komputer dan ponsel 360 px, tulisan bertumpuk).

# 251. Terbit per kategori saat meninjau paket

Diminta user 2027-01-02 11:33 WIB: Dokkai dan Choukai di Persiapan masih kosong karena paket simulasinya belum terbit, dan saat meninjau harus ada pilihan menerbitkan per kategori dengan nomor paket yang dibuat sistem. Melengkapi docs/207 dan docs/250.

## Yang berubah

1. **Tambah Materi > Semua materi > Paket simulasi > Lihat isi**: bagian "Terbitkan per kategori" berisi satu baris per kategori (Kanji, Kosakata, Grammar, Reading, Choukai) dengan tombol **Terbitkan ke Persiapan**. Setelah terbit, baris itu menulis nomor paketnya, misalnya `DK.000003`, dan tombolnya menjadi **Tarik**. Keduanya bertanya dulu.
2. **Terbitkan lengkap** (dulu "Terbitkan ke siswa") menerbitkan semua kategori sekaligus dan membuka simulasinya.
3. Paket yang baru terbit sebagian tidak pernah muncul di Simulasi dan soalnya tidak dipakai simulasi "Susun otomatis", karena simulasi harus lengkap.
4. Ruang kuis dan materi impor juga menulis nomor paket Persiapan setelah terbit. Menerbitkannya tetap satu tombol, karena kategorinya sudah dipilih di sana.
5. Daftar paket menulis kategori mana yang sudah terbit.

## Nomor paket

- Dibuat server saat kategori terbit (`exam_setup.numbers_of`), dengan aturan yang sama dengan docs/250: nomor kosong berikutnya di jenis dan level itu. Soal yang terbit lebih dulu tetapi belum bernomor didahulukan.
- Kategori yang ditarik lalu diterbitkan lagi kembali ke nomor yang sama. Menerbitkan paketnya lengkap sesudahnya juga tidak mengubah nomor yang sudah ada.
- Halaman tidak pernah menebak nomor sebelum terbit.

## Server

- Tabel baru `exam_pack_parts` (paket, kategori, siapa, kapan). `question_service.released_parts()` membuat soalnya terlihat siswa, `simulation_ready()` menahannya dari simulasi.
- `PUT /admin/exam-packs/{id}/parts/{kategori}` dan `POST /admin/exam-packs/{id}/numbers`, hanya akun official.
- Menarik paket yang terbit lengkap juga menarik semua kategorinya.
- Soal kategori yang terbit juga bisa terambil di Ujian kelas dan Kuis, sama seperti soal terbit lainnya.

## Uji

`tests/test_prep_packs.py` dan `e2e/pack-parts.mjs` di 1440, 390, dan 360 px (data dari `e2e/prep-packs-seed.py`).

## Choukai JLPT yang hilang (laporan user 2027-01-02 13:10 WIB)

Choukai N1 yang sudah terbit bernomor `CK.000017`, tetapi tidak ada di Persiapan N1. Sebabnya `exam_program.is_jft`: materi yang hanya punya audio tidak punya dokumen (`None`), dan `None` ikut masuk ke daftar dokumen JFT. Setelah ada satu materi audio JFT, semua audio JLPT dianggap JFT, jadi nomornya melanjutkan paket Choukai JFT dan soalnya tampil di JFT.

`None` tidak pernah lagi masuk ke daftar itu. Soal yang terlanjur bernomor di JFT pindah sendiri ke levelnya saat Persiapan level itu dibuka, dan paket JFT yang menjadi kosong serta belum pernah dikerjakan dihapus supaya nomornya dipakai lagi. Dijaga `test_jlpt_listening_is_not_taken_for_jft`.

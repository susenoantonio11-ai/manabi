# Soal yang ditinjau selalu segaris (2026-12-29)

Laporan user 2026-12-29 12:56 WIB: di Tambah Materi, daftar "Tinjau soal yang ditemukan" menampilkan soal ke-9 sebagai kolom sempit di kiri soal ke-10.

- Penyebab: di komputer, bagian meja Materi memakai dua kolom (nama bagian 148 px, isi di kanan). Nama bagian hanya memesan 9 baris di kolom kiri, jadi isi ke-10 dan seterusnya (soal ke-9, tombol "Tampilkan lagi") jatuh ke kolom nama bagian.
- Perbaikan (`material-desk.css`): semua isi bagian selalu di kolom kanan, nama bagian saja di kolom kiri, berapa pun banyak isinya. Tombol di akhir daftar tetap sebesar tulisannya.
- Ponsel dan tablet tidak berubah (satu kolom).
- Isi soal yang tercampur bukan masalah tampilan: itu hasil baca berkas. Materi yang diproses sebelum pembaca soal diperbarui (docs/36) masih menyimpan hasil lama sampai admin menekan "Proses ulang". Sistem tidak memproses ulang sendiri.

Tes: `e2e/add-material.mjs` (12 soal, semua kartu selebar dan segaris).

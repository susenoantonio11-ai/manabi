# Soal Latihan: jawabannya harus materi yang dipelajari (docs/245)

Diminta user 2027-01-02 08:06 WIB, dengan contoh 〜最中に: soalnya harus soal yang JAWABANNYA 最中に, bukan soal yang sekadar memuat tulisan 最中に. Berlaku untuk semua kelas. Melengkapi docs/128.

## Penyebab

`material_practice._grammar` mengambil semua soal yang ditandai untuk polanya dan semua soal yang kalimatnya memuat polanya. Buku 文法 menandai sepuluh soal per pola, termasuk soal tentang akhir kalimatnya (最中に、電池が（切れた）), jadi soal itu ikut masuk.

## Aturan sekarang

| Kelas | Soal yang masuk |
| --- | --- |
| Grammar | jawaban benarnya pola itu (sedikitnya dua huruf atau separuh bagian polanya). Soal ★: potongan di ★ yang harus polanya |
| Grammar, materi berupa judul (敬語, 自動詞と他動詞) | soal yang ditandai untuk materi itu, karena tidak ada satu bentuk yang bisa dicek |
| Kanji, Vocabulary | kanji atau kata itu yang ditanyakan, atau menjadi jawabannya |
| Reading, Daily Conversation | soal dari teks itu. Teks lain hanya bila jawabannya memuat kata pelajarannya |
| Drill pola | hanya contoh kalimat pola itu. Pola yang mirip hanya menjadi pilihan yang salah |

- Tidak lagi dihitung: pola di kalimat atau bacaan saja, dan materi yang hanya menjadi pilihan yang salah. Tanda di soal tidak cukup, jawabannya tetap dicek.
- Soal yang ditandai untuk pola lain yang bentuknya sama (られる受身 dan られる尊敬) tetap milik pola itu.
- Soal yang tidak masuk tidak dihapus, dan tetap dipakai di Persiapan dan Ruang Belajar.
- Latihan lama yang belum selesai tidak ditawarkan lagi (`RULE` di `material_practice.py`).
- Pembahasan soal bacaan "（　）に入る最もよいもの" menampilkan kalimat dari bacaannya, bukan kalimat perintahnya yang diisi jawaban.

Diukur pada soal empat buku 文法 (N4 sampai N1): setiap pola tetap punya soal, kebanyakan 5 sampai 8. Yang tinggal satu: ～だろう (N4), ～てもさしつかえない (N2), ～に～を重ねて (N1).

Tes: `backend/tests/test_material_practice.py`, `e2e/material-practice.mjs`.

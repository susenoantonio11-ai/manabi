# 127. Ruang Belajar 自習室

Desain disetujui user 2026-12-25 22:25 WIB: "design sempurna! terapkan! untuk ponsel harus benar-benar diperiksa agar tidak ada tulisan yang timpang tindih dan berantakan."

## Alur
`/exam` > Persiapan > Soal ujian > `/exam/study?exam=jlpt&level=N&class=...` (JFT: `exam=jft&class=...`, kanji dan kosakata satu bagian 文字と語彙). Nomor sesi (`s`) dan soal (`q`) ada di alamat, jadi muat ulang dan pulang dari pelajaran selalu ke soal yang sama.

## Isi
| Bagian | Sumber |
| --- | --- |
| Soal | Learning Materials, sesi latihan mode `learning` |
| Hiragana, terjemahan | `/study/reader` dan terjemahan AI yang tersimpan |
| Kamus | kamus Smart Classroom (JMdict), contoh Tatoeba |
| Petunjuk, naskah audio | `/practice/sessions/{id}/study/hint` dan `/study/script`, disusun `services/study_room.py` |
| Alasan setiap pilihan | penjelasan tersimpan, belum ada = ditulis jujur |
| Bongkar soal | pola, goresan KanjiVG, kosakata, kalimat bukti |
| Kata yang kamu tandai | Favorit siswa yang disimpan dari soal ini |

## Warna nomor
Hijau penuh = benar tanpa bantuan. Garis hijau = benar dengan bantuan. Kuning = diulang. Bantuan dicatat server di `config.study` sesi itu, tanpa tabel baru.

## Naskah audio
Terbuka sesudah didengar beberapa kali atau sesudah menjawab. Tanpa bantuan: semua alat mati sampai soal dijawab.

## Akun official
Kelas yang belum punya soal menampilkan tombol soal contoh. Contohnya ditandai dan tidak masuk riwayat (docs/123).

## Belum ada
- Audio Choukai JFT dari soal nyata.
- Terjemahan memerlukan AI yang aktif, mati = pemberitahuan jujur.

Tes: `backend/tests/test_study_room.py`, `e2e/study-room.mjs`.

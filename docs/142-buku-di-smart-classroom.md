# Isi buku kurikulum di Smart Classroom Introduce to Japanese

Diminta user 2026-12-26 15:54 WIB: semua materi buku kurikulum Introduce to Japanese dimasukkan langsung ke Smart Classroom, termasuk latihan dan choukainya.

## Susunan kelas

`/course/introduce-to-japanese/class` punya 101 pelajaran dalam lima modul (`frontend/src/lib/intro-curriculum.ts`):

| Modul | Hari | Isi |
| --- | --- | --- |
| Hiragana | 1 sampai 8 | 19 pertemuan huruf dan 8 hari |
| Katakana | 9 sampai 15 | 17 pertemuan huruf dan 7 hari |
| Tunas | 16 sampai 30 | 15 hari |
| Daun | 31 sampai 45 | 15 hari |
| Ujung daun | 46 sampai 65 | 20 hari |

Di hari yang mengajarkan huruf, pertemuan hurufnya selalu mendahului pelajaran harinya, karena kata dan percakapan hari itu memakai huruf yang baru dipelajari.

- Hari memakai id `hari-1` sampai `hari-65`. Huruf memakai id lama (`h2`, `k5`), kecuali pertemuan yang dipecah: `bh…` dan `bk…`. `was` menyimpan id lamanya, jadi tautan lama tetap terbuka.
- Progres lama di perangkat siswa dipindahkan sendiri (`upToDate` di `intro-progress.ts`). Pertemuan lama yang sudah selesai membuat semua pecahannya ikut selesai.

## Isi setiap hari

- Smartboard, langkah 形: 漢字, ことば, 会話, 文型, 読む, 聞く (hanya langkah yang ada isinya). Naskah choukai tertutup sampai siswa membukanya.
- Materi: isi yang sama dalam satu halaman, dengan tautan ke halaman bukunya.
- Latihan: Kosakata, Pola kalimat, Choukai, Bacaan, Percakapan, Flashcard. Pertemuan huruf mendapat latihan kelima, "Teliti huruf" (huruf hilang, cari huruf, hitung ketukan).
- Soal mendengar mencocokkan ucapan dengan TULISAN JEPANG, artinya kecil di bawahnya (user 13:03 WIB). Soal bacaan memakai pertanyaan dan pilihan bahasa Jepang (user 13:28 WIB). Choukai tetap di Smart Classroom (user 15:55 WIB).

## Isi buku tidak ada di repo

Repo ini publik dan isi buku berhak cipta. Isinya ada di berkas `kelas.json` di dalam paket ZIP yang sama dengan buku digital (docs/139). Akun official mengunggah ZIP di bagian bawah `/about/kurikulum`.

- `services/curriculum_book.py` memeriksa `kelas.json` saat diunggah. Paket tanpa berkas itu tetap diterima, `lessons` bernilai false.
- `GET /site/curriculum/{version}/class` memberi isinya dengan syarat akses yang sama dengan isi buku.
- `components/intro/class-pack.ts` membaca dan memeriksanya di browser. Belum diunggah, gagal, atau belum boleh dibuka = keterangan jujur, dan pertemuan huruf tetap jalan dengan isi yang sudah ada di situs.
- Suara memakai audio buku lewat `bookClip(day, key, lang)`.

Isi bahasa Jepangnya belum diperiksa guru atau penutur asli.

## Tes

`e2e/introduce-book.mjs` (perlu `BOOK=buku.zip`), `introduce-japanese.mjs`, `introduce-master.mjs`, `class-dashboard.mjs`, `long-lists.mjs`, dan `backend/tests/test_curriculum.py`.

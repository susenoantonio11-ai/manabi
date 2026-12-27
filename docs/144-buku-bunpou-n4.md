# Buku 文法 N4 di dalam MANABI

Diminta user 2026-12-26 17:53 sampai 18:41 WIB. Buku kurikulum kedua, khusus tata bahasa N4: 107 pola, 13 bengkel, gerbang, dan simulasi, 12 minggu, empat jilid. Langkahnya sama dengan buku pertama dan Smart Classroom: めあて, 形, 場面, 練習, まとめ.

## Satu paket, lima tempat

Repo ini publik dan isi bukunya berhak cipta, jadi repo hanya menyimpan judul (`components/about/curriculum-n4-outline.json`). Akun official mengunggah satu ZIP di bagian bawah `/about/kurikulum#bunpou-n4`. Paketnya memakai format buku pertama (docs/139) dengan slug `bunpou-n4`, ditambah `guru.json` (`manabi-grammar/1`).

| Tempat | Isinya | Kode |
| --- | --- | --- |
| Halaman Kurikulum | Penjelasan di `#bunpou-n4`, bukunya di `#n4-1` sampai `#n4-120` | `curriculum-grammar.tsx`, `curriculum-book.tsx`, `book-player.ts` |
| Grammar Library | Pola yang belum ada dibuat, kolom kosong diisi. Tulisan yang sudah ada tidak ditimpa | `services/grammar_book.py` |
| Tambah Materi, Soal dan kuis | Satu draf per minggu, terbit setelah akun official menandainya sudah diperiksa | `quiz_drafts`, `quiz_service.publish` |
| Grammar Smart Classroom N4 | Roadmap menurut minggu di buku, tab Materi berisi bagian bukunya beserta suara | `groupByBook`, `book-lesson.tsx` |
| Tambah Materi, Video Sensei | Naskah siap muncul begitu polanya dipilih | `ready-script.tsx`, `GET /admin/explainer-videos/ready-script` |

Tanpa paket, semua halaman tetap berjalan seperti sebelumnya dan pembacanya menulis bahwa isinya belum tersedia.

## Alamat tercetak

`#n4-1` sampai `#n4-120` tercetak sebagai QR. Alamat itu tidak boleh diubah dan harus dikenali tanpa login. Semua tanda buku ini berawalan `n4-` atau berakhiran `-n4`, itulah cara halaman membedakan bukunya (`bookOfHash`).

## Soal

Kunci soal tercetak di buku, jadi soalnya tidak dipakai di Simulasi JLPT (`not_printed()`). Soalnya dipakai di tab Latihan pola yang sama, Persiapan, Ujian kelas, dan Kuis. Soal di halaman buku memberi skor dari jawaban pertama dan membuka pembahasan setelah jawabannya benar.

## Naskah video

Naskah disimpan utuh dengan tag nada dan gestur, lalu dibuka sebagai naskah satu lembar (docs/94), jadi salam tetap docs/62 tidak ditambahkan lagi. Membukanya tidak memakai AI atau saldo. Naskah lain untuk pola yang sama tidak disentuh. Pola yang sudah punya video tidak menampilkan kartunya.

## Batas

- Level setiap pola adalah perkiraan. JLPT tidak menerbitkan daftar resmi.
- Isi bahasa Jepangnya belum diperiksa guru atau penutur asli.

## Tes

`e2e/bunpou-book.mjs` (perlu `BOOK=buku.zip`, tanpa itu hanya bagian publik), `e2e/curriculum.mjs`, `backend/tests/test_grammar_book.py` (isi karangan, bukan isi buku), dan `backend/tests/test_curriculum.py`.

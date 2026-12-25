# 67. Learning Center dan Kanji Library lama dihapus

Permintaan user (2026-12-22): "hapus juga halaman learning center lama, dan kanji library lama". Data dan API tidak dihapus.

## Pengalihan alamat lama (`next.config.ts`, 307)

| Alamat lama | Tujuan |
|---|---|
| `/practice`, `/practice/materials` | `/#program` (sejak 2026-12-25, dulu `/course`, docs/118) |
| `/practice?mode=exam` | `/exam` |
| `/practice?mode=review|random|bookmark|learning` | `/practice/start` (query terbawa) |
| `/library/kanji` | `/kanji` |
| `/library/kanji?kanji=X` | `/kanji/learn?kanji=X` (di luar daftar N5-N1: `/library/kanji/X`) |
| `/library/kanji?view=flashcard|quiz|writing` | `/kanji/learn?tab=practice&drill=...` |

## Fungsi lama dan tempat barunya

| Fungsi | Sekarang |
|---|---|
| Review, Acak, Bookmark soal | `/practice/start` (langsung membuat sesi), tombol di Exam Center, tautan di Jadwal Belajar, Analitik, notifikasi |
| Mode belajar per kategori | Kelas Practice Kanji/Grammar/Dokkai/Choukai, atau `/practice/start?mode=learning&category=` |
| Flashcard, kuis, latihan menulis kanji | Kanji Learning, tab Latihan |
| Cari kanji, kanji yang ditandai | Kanji Hub, bagian "Cari kanji dan kanji favorit" |

Tidak dipindahkan (API tetap ada): sesi campuran dengan pilihan materi + kategori + kesulitan sekaligus, daftar semua materi
dalam satu halaman, filter kanji menurut goresan/kategori/status, unduh CSV/JSON kanji, dan tombol "Lengkapi arti Indonesia (AI)".

Tetap dipakai: `/practice/session/[id]`, `/practice/materials/[id]`, `/library/kanji/[char]`.

Uji: `e2e/removed-pages.mjs`.

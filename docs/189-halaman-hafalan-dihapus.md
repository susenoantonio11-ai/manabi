# 189. Halaman hafalan gabungan (Memorization 暗記) dihapus

Diminta user 2026-12-28 20:03 WIB ("sekalian hapus ini", dengan tangkapan layar `/cards/study?kind=kanji`).

## Yang dihapus

Halaman `/cards/study` beserta komponennya (`vk-study.tsx`, `flashcard-review.tsx`, `study-cards.tsx`) dan teksnya. Statistik, status hafalan, dan
riwayat review 30 hari hanya ada di halaman itu, jadi tidak punya layar lagi. Data kartu, jadwal ulang, riwayat jawaban, dan API `/cards/*`
tidak diubah.

## Pengganti

| Dulu | Sekarang |
| --- | --- |
| `/cards/study?kind=kanji` | dialihkan ke `/kanji/flashcard` |
| `/cards/study`, `/cards` | dialihkan ke `/vocabulary/flashcard` |
| Lonceng "n kartu perlu diulang" | satu pengingat untuk kata dan satu untuk kanji |
| My Learning, "Yang mulai kamu lupakan" | dua tombol: Vocabulary Flashcard dan Kanji Flashcard |
| Ruang Belajar, "Kata yang kamu tandai" | langsung membuka Paket Materi di level katanya (`?level=3&pack=material`) |

Alamatnya hanya di `frontend/src/lib/flashcard-links.ts`.

## Kartu dari semua level

Halaman lama mengulang kartu dari semua level sekaligus, sedangkan halaman flashcard dibagi per level dan paket. Supaya angka di pengingat bisa
benar-benar dikerjakan, kedua halaman flashcard menampilkan baris "n kanji waktunya diulang" di atas tab level. Satu tombol mengeluarkan semua
kartu yang jadwalnya sudah tiba, juga kata di luar daftar level dan kartu yang tidak ada di Paket Materi. Tidak ada kartu = barisnya tidak tampil.

Hitungan di lonceng, My Learning, dan baris itu berasal dari satu fungsi (`card_review_log.due_cards`), dan putarannya memakai
`pack=due` di `/kanji-library/study` dan `/vocab/flashcard/study`.

Dijaga `e2e/flashcard-due.mjs` sampai 360 px, `tests/test_vocab_flashcard.py`, dan `tests/test_kanji_library_api.py`.

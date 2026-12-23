# 88. Edit tulisan langsung di papan

Permintaan user (2026-12-23 22:01 WIB): hasil pencocokan antara suara dan tulisan di papan tulis langsung bisa diedit di papan tulisnya.

## Cara pakai (admin, Add Material, kartu tinjauan video)
1. Tekan "Edit di papan". Video berhenti dan semua poin papan tampil.
2. Klik tulisan mana pun lalu ubah di tempatnya. Enter atau Esc = selesai. "Batalkan" mengembalikan semua perubahan yang belum disimpan.
3. Di bawah papan: letak (arti, 作り方, tabel, 例文, ポイント, まとめ), waktu muncul, dengarkan, urutan, hapus dari papan, tambah tulisan.
4. "Simpan papan". Untuk video yang sudah tayang tombolnya "Simpan dan tayangkan", karena penyimpan sama dengan penyetuju.

## Aturan data
- Ucapan tidak pernah berubah. Saat teks atau waktu poin yang berasal dari ucapan diedit, ucapan itu dilepas dari papan (`role` kosong) dan dibuat catatan (`note: true`) di tempat dan urutan yang sama. Karena itu CC dan nilai kecocokan tetap memakai kata yang benar-benar terdengar.
- Hanya memindahkan letak, urutan, atau menghapus dari papan tidak membuat catatan baru.
- Tulisan kosong dibuang. Furigana dihitung server saat disimpan.
- Kepala papan berasal dari materi pola dan papan soal dari Question Bank, jadi keduanya tidak diedit di sini.
- Backend tidak berubah (`PATCH /admin/explainer-videos/{id}`, khusus admin).

## Kode dan uji
`board-editor.tsx`, `video-board.tsx` (`BoardEdit`), `explainer-video-player.tsx`, `explainer-video-studio.tsx`, teks `video.write` di locales. Uji: `e2e/board-write.mjs`.

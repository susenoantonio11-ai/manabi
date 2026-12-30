# 215. Baris hak cipta setinggi tulisannya

Diminta user 2026-12-30 21:32 WIB: bagian hak cipta di bagian bawah halaman masih lebar, dipersempit seukuran tulisannya saja.

## Yang berubah
- Baris hak cipta sekarang 31 px (dulu 79 px di komputer, 83 px di ponsel). Ruang kosong di bawah tulisannya dihapus.
- Ruang kosong itu dulu menjaga tautan kolom terakhir supaya tidak tertutup foto chat Sensei. Penggantinya: kelompok tautan diberi ruang 72 px di kanan (komputer dan tablet), dan di ponsel butir terakhir kelompok terakhir dibatasi lebarnya supaya berhenti sebelum foto chat.
- Tinggi seluruh bagian bawah di 1440 px menjadi 227 px (dulu 275 px), di 360 px menjadi 593 px (dulu 639 px).

## Berkas
- `frontend/src/components/landing/home.css`
- `e2e/footer.mjs`: baris hak cipta paling tinggi 34 px, dan tidak ada tautan yang tertutup foto chat di 8 lebar layar, 3 halaman, 3 bahasa.

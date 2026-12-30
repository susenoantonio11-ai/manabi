# Bagian bawah halaman tanpa pilihan bahasa

Diminta user 2026-12-30 21:21 WIB: "bahasa yang ada di samping copyright di footer dihapus saja, kan sudah ada di atasnya".

- Pilihan bahasa di `HomeFooter` dihapus. Baris paling bawah hanya hak cipta.
- Bahasa diganti dari panel atas: ikon bola dunia di komputer dan tablet (lebih dari 820 px), di ponsel dari panel menu (tombol garis tiga), di bagian bawahnya.
- Panel atas tampil di semua halaman yang memakai bagian bawah ini (aturan 147), juga untuk tamu.
- Dijaga `e2e/footer.mjs`: bahasa diganti lewat panel atas di 8 lebar, 3 halaman, 3 bahasa.
Lanjutan: baris hak cipta dipersempit di docs/215.

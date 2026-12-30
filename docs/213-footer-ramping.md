# Bagian bawah halaman yang ramping

Diminta user 2026-12-30 20:25 WIB: "rampingkan dan perkecil saja halaman bawah ini".

- Satu komponen `HomeFooter` untuk semua halaman, gayanya hanya di `components/landing/home.css`.
- Komputer: lambang 40 px dan "Tanya Manabi Sensei" di kiri, lima kelompok tautan di kanannya, huruf 14 px, satu baris tautan 26 px.
- Baris hak cipta dan pilihan bahasa rata kiri, jadi tidak tertutup foto Sensei. Ruang kosong 5,5rem di bawahnya dihapus (di komputer dan tablet tinggal 44 px, supaya tautan kolom terakhir tidak tertutup).
- Ponsel: dua kolom, baris tautan 32 px, pilihan bahasa 40 px, "Tentang MANABI" dua kolom.
- Semua tautan, tanda "Segera", dan pilihan bahasa tetap ada.
- Dijaga `e2e/footer.mjs` dari 1440 sampai 360 px.

## Pilihan bahasa dihapus (docs/214)

Lihat `214-footer-tanpa-bahasa.md`.

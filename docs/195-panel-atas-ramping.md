# 195. Panel atas yang ramping

Permintaan user 2026-12-28 22:34 WIB: panel lambang MANABI di beranda diperamping lagi karena terlihat sangat besar. 22:35 WIB: shinkansennya tetap.

| Bagian | Sebelum | Sekarang |
| --- | --- | --- |
| Panel atas, komputer dan tablet | 80 px | 56 px |
| Panel atas, ponsel | 64 px | 52 px |
| Baris kedua di ponsel dan tablet (Beranda, Jelajahi, pencarian) | 66 px | 54 px |
| Lambang, komputer | 56 px | 40 px |
| Lambang, ponsel | sampai 43 px | sampai 36 px |
| Tombol dan pencarian, komputer | 44 sampai 46 px | 36 px |
| Garis biru nila di bawah | 8 px | 4 px |

- Panelnya satu komponen (`LandingNav`), jadi ukurannya sama di semua halaman.
- Tinggi panel hanya dari `--mnb-bar` di `globals.css`. `--mnb-head` = pita + panel, dan jarak lompatan ke bagian halaman ikut `--mnb-bar`.
- Tagline satu baris di komputer 7,4 px (sebelumnya 8 px): tulisan di samping lambang dibuat sedikit lebih lebar dari lockup biasa, supaya tidak ikut mengecil menjadi 5,7 px. Di ponsel tetap dua baris 10 px.
- Pita shinkansen tidak berubah.
- Dijaga `e2e/top-menu.mjs`.

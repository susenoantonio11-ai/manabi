# Ruang yang benar sejak awal di tab Pembahasan (user 2027-01-01 14:43 WIB)

Laporan user: saat video Sensei yang baru dibuka, papan tulis hijau dan foto Sensei lama tampil beberapa detik, baru kemudian ruang baru.

**Sebab.** Browser baru tahu Senseinya terekam seluruh badan setelah bingkai pertama video terbaca. Hanya rekaman tegak (tinggi lebih dari 1,3 kali lebar) yang dikenali lebih awal, sedangkan avatar sampai paha berukuran 800 x 958. Selama menunggu, yang tampil papan lama. Makin lambat jaringannya, makin lama papan itu terlihat.

**Sekarang.**
1. Server membaca badan yang terekam satu kali per video (`services/framing.py`) dan menyimpannya di `explainer_videos.framing`: `full`, `bust`, atau `unknown`. Video lama dibaca sendiri setelah deploy, dan hasil olahan yang baru dibaca lagi.
2. Pemutar memilih ruangnya dari jawaban itu sejak awal. Belum terbaca server = ruang terang, jadi papan lama hanya tampil bila videonya terbukti setengah badan.
3. Foto Sensei lama tidak dipasang lagi di video seluruh badan, dan gambar ruangnya mulai diunduh selagi daftar videonya dimuat.

Video lama setengah badan tetap memakai papan tulis lama (keputusan user 2026-12-31 15:50 WIB).

Ukuran badan dihitung di dua tempat yang harus sama: `services/framing.py` dan `video-figure.tsx`. Dijaga `tests/test_framing.py` dan `e2e/explainer-screen.mjs` (`ONLY=room,roomPhone`) sampai 360 px.

# 250. Persiapan per paket dan kunci berurutan

Diminta user 2027-01-02:

- 10:09 WIB: Persiapan ditata per paket dan per jenis soal, misalnya Grammar `BP.000001` dan Choukai `CK.000001`. Simulasi tetap satu paket berformat lengkap.
- 10:16 WIB: paket Persiapan tidak memakai nama simulasi. Bagian simulasi masuk ke paket jenisnya dengan nomornya sendiri. Simulasi berikutnya terkunci sampai yang sebelumnya selesai, begitu juga paket Persiapan (10:17 WIB).
- 10:19 WIB: soal Persiapan yang sudah ada ikut dirapikan ke Gengo Chishiki, Dokkai, dan Choukai.
- 10:37 WIB: "persiapan perpaket kerjakan" (rancangan revisi 3).

## Paket

| Jenis | JLPT | JFT |
| --- | --- | --- |
| Kanji | `KJ` | ikut `KK` (文字と語彙) |
| Kosakata | `KK` | `KK` |
| Grammar | `BP` | `BP` (会話と表現) |
| Membaca | `DK` | `DK` |
| Mendengar | `CK` | `CK` |

- Nomor dihitung sendiri untuk setiap ujian, level, dan jenis. Tersimpan di `prep_packs` dan `prep_pack_questions`, satu soal satu tempat.
- Hanya soal yang terlihat semua siswa dan kuncinya sudah diperiksa yang mendapat paket. Draf tidak mendapat nomor.
- Kumpulan yang besar dipecah menjadi sekitar 20 soal (`SIZE`), setiap paket memuat semua jenis soalnya, dan soal dari satu bacaan tidak terpisah. Kumpulan kecil digabung dulu (`SMALL`) selama paketnya belum pernah dibuka siswa.
- Soal yang sudah ada mendapat nomor lebih dulu, bagian simulasi sesudahnya. Urutan ini belum dipilih user secara khusus. Untuk membaliknya: `SIMULATION_FIRST = True` lalu `python -m scripts.renumber_prep_packs`. Isi paket dan hasil siswa tidak berubah.
- Soal baru mendapat nomor kosong berikutnya, diisi saat daftar paketnya dibuka (kunci di database, aman saat dua backend berjalan).

## Kunci

- Paket terbuka bila paket sebelumnya selesai, atau pernah dibuka siswa itu sebelumnya.
- Selesai = semua soalnya dijawab dan dikumpulkan (Ruang Belajar: semua dijawab), atau waktunya habis. Tanpa nilai minimal.
- Persiapan dan Simulasi dihitung terpisah: mengerjakan bagiannya di Persiapan tidak menyelesaikan simulasinya.
- Dijaga server (`pack_locked`, 409). Akun official tidak dikunci.
- Simulasi utuh yang dikerjakan sebelum aturan ini tetap dihitung.

## Layar

- "Paket Soal": tab 言語知識, 読解, 聴解, lalu "Per paket" (awal) atau "Campuran acak". Paket berstatus Terbuka, Lanjut 7/20, Nilai 86, atau Terkunci dengan syaratnya.
- Paket dikerjakan utuh. Banyaknya soal, panjang ujian, dan bagian yang ikut hanya bisa diatur di Campuran acak.
- Paket yang belum selesai dilanjutkan di soal yang sama, tombolnya "Lanjutkan".
- "Semua" kelas sekaligus selalu campuran acak, karena setiap kelas punya urutannya sendiri.
- Pilihan "Susun otomatis" yang tersimpan di perangkat siswa sebelum pembaruan ini tidak dibawa, jadi semua mulai dari per paket.
- Aplikasi Android lama yang mengirim "susun otomatis" mendapat paket pertama bila belum ada yang selesai.

## Uji

`tests/test_prep_packs.py`, `tests/test_exam_pack.py`, dan `e2e/prep-packs.mjs` (data dari `e2e/prep-packs-seed.py`) di 1440, 820, 390, dan 360 px.

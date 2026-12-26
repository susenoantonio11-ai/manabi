# Halaman Kurikulum di About MANABI

Permintaan user 2026-12-26 14:04 dan 14:15 WIB. Alamat: `/about/kurikulum`, panel Jelajahi > About MANABI > Kurikulum, dan di bagian bawah halaman.

## Alamat QR tidak boleh diubah
Buku cetak Introduce to Japanese memuat 101 kode QR ke `https://manabi.nexstudio.id/about/kurikulum` dengan tanda `#hari-1` sampai `#hari-65`, `#h1` sampai `#h19`, dan `#k1` sampai `#k17`. Halaman ini harus terbuka tanpa login, dan setiap tanda `#` membuka bagiannya. Nama bagian ada di `components/about/curriculum-outline.json`.

## Isi halaman
- Tanpa tanda `#`: penjelasan kurikulum, terbuka untuk semua orang. 13 minggu dalam empat tahap, enam sesi sehari, empat gerbang, dan jalan ke bukunya.
- Dengan tanda `#`: bukunya, satu bagian per layar. Ada suara per kalimat, video goresan, menulis di layar, soal di halaman, latihan kata, Pelan, dan pemilih bagian. Dua halaman berdampingan bila layarnya cukup lebar.
- Judul bagian selalu tampil walau isinya terkunci. Sesudah masuk, siswa kembali ke bagian yang sama.
- Belajar dari hari atau pertemuan huruf dicatat sebagai hadir. Teks Jepang yang disorot bisa disimpan ke Favorit.

## Hak akses
Pilihan awal: penjelasan untuk semua orang, isi buku untuk siswa yang sudah masuk (ID Siswa dan program aktif) dan akun official. Akun official bisa mengubahnya menjadi semua orang di bagian bawah halaman, tanpa deploy. Dijaga server.

Setiap pilihan akses disimpan dengan tombol Simpan, yang berubah menjadi Tersimpan (user 2026-12-26 15:48 WIB).

## Unduh buku (user 2026-12-26 15:45 dan 15:48 WIB)
- Panel "Unduh buku" di bawah sampul berisi dua berkas: PDF dan versi bersuara (.html). Akun official mengunggah dan menggantinya di panel itu, berkas lama dihapus. Paket ZIP hanya untuk isi yang dibaca di situs.
- Akun official mengunduh keduanya. Siswa dengan program aktif hanya mendapat PDF, dengan nama dan ID Siswa di tepi bawah setiap halaman (`stamp`), dibuat sekali lalu disimpan. Bisa ditutup lewat "Siapa yang boleh mengunduh PDF". Tamu tidak pernah bisa mengunduh, juga saat isi bukunya dibuka untuk semua orang.
- Alamat unduhan bertanda tangan dan hanya berlaku sebentar.

## Isi buku tidak ada di repo
Repo ini publik dan bukunya berhak cipta. Isinya berupa paket ZIP `manabi-book/1` yang dibuat `alat/paket.py` di folder sumber buku, lalu diunggah akun official di bagian bawah halaman. Server memeriksa paketnya, membukanya ke object storage, dan langsung memakainya. Edisi lama tersimpan dan bisa dipakai lagi. Buku berubah = jalankan `paket.py`, unggah lagi, dan salin `kerangka.json` ke `curriculum-outline.json` bila judul harinya berubah.

## Kode
- Backend: `services/curriculum_book.py`, `api/v1/endpoints/curriculum.py`, tabel `curriculum_books` dan `curriculum_files`, tes `tests/test_curriculum.py`.
- Frontend: `components/about/`. `book-player.ts` = pemutar, halaman bukunya di shadow root supaya gaya situs dan gaya buku tidak bercampur. Dua halaman berdampingan ditandai `data-berdampingan` pada `#buku`.
- Uji: `BOOK=buku.zip node e2e/curriculum.mjs`, membuka 101 alamat di komputer dan ponsel 360 px.

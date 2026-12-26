# 132. Satu pintu masuk di Smart Exam Room

Dikoreksi user 2026-12-26 07:10 WIB (halaman pengaturan dan halaman utama sama-sama punya tombol masuk, artinya ada dua pintu), mockup disetujui dan disuruh kerjakan 07:19 WIB.

## Cara kerjanya
1. **Pilihan cepat** di `/exam` (kegiatan, ujian, kelas, level, target, panjang ujian, banyaknya soal) langsung berlaku di kartu ujian.
2. **Atur lebih rinci** (`components/exam/setup/rules-panel.tsx`) terbuka di bawah pilihan itu, tanpa pindah halaman. Isinya empat baris: yang ikut, asal soal, waktu dan suara, bantuan dan jawaban. Setiap baris menulis isinya saat tertutup.
3. Tombol di panel hanya **Simpan**, lalu berubah menjadi **Tersimpan**. Panel tidak pernah memulai ujian.
4. **Masuk ruang ujian** hanya ada di kartu ujian. Selama ada perubahan yang belum disimpan, tombolnya mati dan bertuliskan "Simpan dulu".
5. Kartu yang memakai pengaturan siswa bertanda "Pengaturanmu". "Kembalikan ke awal" menghapusnya.

Tombol kartu Persiapan tetap membuka `/exam/prep` (docs/129). Pengaturan yang disimpan dipakai di sana (`PrepMine`), dan "Pakai pilihan cepat" mengembalikan panel "Susun soalmu".

## Yang disimpan
Per jenis kegiatan, di perangkat siswa (`manabi.exam.rules`, `useRules`). Bagian yang dimatikan, paket pilihan, dan soal yang dilanjutkan hanya berlaku di level dan kelas tempat disimpannya, aturan lain ikut ke level lain. "Latih bagian ini saja" mengisi pengaturan yang sama dengan kertas lain dimatikan.

## Alamat
`examOptionsHref()` membuka `/exam?type=...&open=rules`, atau `open=saved` untuk riwayat soal otomatis. Halaman `/exam/setup` dihapus, alamatnya dan `/exam/jlpt` dialihkan ke sini.

## Kode
Susunan soal dan cara memulainya hanya di `useSetupRun` (`components/exam/setup/use-setup.ts`), dipakai kartu dan halaman Persiapan. Server tidak berubah (docs/130).

## Tes
`e2e/exam-setup-seed.py` lalu `e2e/exam-setup.mjs` (`ONLY=look` untuk tampilan 1440 sampai 360 px, `ONLY=run` untuk alurnya).

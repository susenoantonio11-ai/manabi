# 135. Hasil AI di kelas dibuat sekali untuk semua siswa

Disetujui user 2026-12-26 08:52 WIB ("kerjakan keduanya"). Tujuannya token AI tidak terpakai lagi setelah hasilnya ada.

## Yang disimpan permanen
Tabel `ai_text_results`, lewat `once()` di `backend/app/services/ai_store.py`:
- terjemahan per kalimat (`POST /study/reader`, juga transkrip Choukai dan Ruang Belajar)
- Comprehensive Explanation (`POST /study/explain`)
- terjemahan asal-usul kanji (`POST /library/kanji/{char}/origin/translate`)

Sebelumnya ketiganya hanya diingat di memori server dan dibayar lagi setiap server dimulai ulang.

## Aturannya
- Kuncinya sidik jari dari jenis, versi perintah AI, bahasa, dan teksnya. Salah satunya berubah = dibuat baru. Teks siswa tidak disimpan.
- Satu kelas membuka teks yang sama bersamaan = satu panggilan AI, yang lain menunggu paling lama 60 detik lalu diberi tahu (`ai_busy`).
- Terjemahan yang kurang atau bergeser tidak masuk database, hanya diingat sampai server dimulai ulang.
- Hasil yang tersimpan tetap terbuka walau AI mati atau batas harian siswa habis.
- Fitur baru yang menulis hasil AI untuk teks yang sama bagi semua siswa memakai `once()`, jangan membuat cache memori sendiri.

## Penjelasan soal lama
`POST /questions/{id}/enrich` hanya untuk akun official. Siswa tidak melihat tombolnya, penjelasan yang sudah ada tetap terbaca.
Penjelasan jawaban untuk siswa dibuat dan disetujui lewat docs/134.

## Yang masih memakai token
Chat Sensei dan AI Tutor memakai token di setiap pertanyaan.

## Tes
`backend/tests/test_ai_store.py`, `backend/tests/test_ai.py` (`test_enrich_is_admin_only`).

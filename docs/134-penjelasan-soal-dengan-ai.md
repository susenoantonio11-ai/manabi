# 134. Melengkapi penjelasan jawaban dengan AI

Disetujui user 2026-12-26 08:18 WIB. Halaman hasil hanya menulis alasan dari penjelasan yang tersimpan (docs/125), jadi soal tanpa
penjelasan tidak punya alasan singkat. Alat ini menghitung soal itu, membuat drafnya, lalu admin yang menyetujui.

## Tempatnya
Tambah Materi > Semua materi > Penjelasan jawaban (`/course/add-material?section=all&why=1`), khusus akun official.

## Yang dihitung
Soal yang benar-benar bisa dikerjakan siswa (`quiz_service.student_ready`, sama dengan tabel persediaan soal) dan belum punya teks
`correct_answer`, atau teksnya ditulis AI untuk isi soal yang sudah berubah (`stale`).

## Alurnya
1. Admin memilih kelas (boleh semua) dan banyaknya, paling banyak 100 sekali jalan. Yang paling sering salah didahulukan.
2. Per empat soal: AI mengerjakannya tanpa kunci (`check_keys`), lalu menulis alasan, catatan tiap pilihan, satu poin, dan terjemahan
   bila belum ada. Soal bergambar dikirim satu per satu bersama gambarnya.
3. Draf ada di `explanation_drafts`. Admin mengubah, menulis lagi, membuang, atau menyetujui. "Setujui yang kuncinya cocok" bertanya dulu.
4. Disetujui = disimpan ke `question_explanations` dengan status terverifikasi, langsung dipakai di hasil ujian, latihan, dan Persiapan.

## Penjaga
- Sidik jari soal dan kunci disimpan di draf. Berubah = tidak bisa disetujui sebelum ditulis lagi.
- Dua kelompok gagal berturut-turut menghentikan antrean. Backend yang dimulai ulang tidak meninggalkan status menggantung.
- Batas harian AI per akun (`ai_daily_limit_per_user`) berlaku: dua permintaan per empat soal.

## Tes
`backend/tests/test_explanation_drafts.py`, `e2e/explanations.mjs` (AI_PROVIDER=mock).
